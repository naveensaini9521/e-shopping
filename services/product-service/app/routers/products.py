import json
import logging
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from shared.database import get_db
from shared.redis.redis_client import get_redis
from shared.kafka.kafka_client import send_event

from .. import models, schemas
from ..auth.keycloak import require_roles

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/products", tags=["Products"])

CACHE_TTL = 300
CACHE_PREFIX = "products"


async def invalidate_product_cache(redis_client: Redis):
    try:
        async for key in redis_client.scan_iter(match=f"{CACHE_PREFIX}:*"):
            await redis_client.delete(key)
    except RedisError:
        logger.exception("Product cache invalidation failed")


async def get_cached(redis_client: Redis, key: str):
    try:
        value = await redis_client.get(key)
        return json.loads(value) if value else None
    except (RedisError, ValueError):
        logger.warning("Unable to read product cache")
        return None


async def set_cached(redis_client: Redis, key: str, value):
    try:
        await redis_client.setex(key, CACHE_TTL, json.dumps(value))
    except (RedisError, TypeError, ValueError):
        logger.warning("Unable to write product cache")


async def product_event(product, event_name: str):
    try:
        await send_event(event_name, {
            "id": product.id,
            "name": product.name,
            "price": str(product.price),
            "category_id": product.category_id,
            "retailer_id": product.retailer_id
        })
    except Exception:
        logger.exception("Failed to publish %s event", event_name)


async def validate_category(db: AsyncSession, category_id: Optional[int]):
    if category_id is None:
        return

    result = await db.execute(
        select(models.Category).where(models.Category.id == category_id)
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=400, detail="Category not found")


async def get_product_or_404(db: AsyncSession, product_id: int):
    result = await db.execute(
        select(models.Product)
        .options(
            selectinload(models.Product.category),
            selectinload(models.Product.store)
        )
        .where(models.Product.id == product_id)
    )

    product = result.scalar_one_or_none()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return product


def check_product_permission(product, user):
    if "admin" in user["roles"]:
        return

    if (
        "retailer" in user["roles"]
        and product.retailer_id == user["sub"]
    ):
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You cannot manage this product"
    )

@router.get("/", response_model=list[schemas.ProductResponse])
async def get_products(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, max_length=200),
    category_id: Optional[int] = Query(default=None, gt=0),
    store_id: Optional[int] = Query(default=None, gt=0),
    retailer_id: Optional[str] = Query(default=None),
    min_price: Optional[Decimal] = Query(default=None, ge=0),
    max_price: Optional[Decimal] = Query(default=None, ge=0),
    db: AsyncSession = Depends(get_db),
    redis_client: Redis = Depends(get_redis)
):
    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        raise HTTPException(
            status_code=400,
            detail="min_price cannot exceed max_price"
        )

    cache_key = (
        f"{CACHE_PREFIX}:list:{skip}:{limit}:"
        f"{search or ''}:{category_id or ''}:"
        f"{store_id or ''}:{retailer_id or ''}:"
        f"{min_price or ''}:{max_price or ''}"
    )

    cached = await get_cached(redis_client, cache_key)
    if cached is not None:
        return cached

    query = (
        select(models.Product)
        .options(selectinload(models.Product.category))
    )

    if search:
        query = query.where(models.Product.name.ilike(f"%{search}%"))

    if category_id is not None:
        query = query.where(models.Product.category_id == category_id)
    
    if store_id is not None:
        query = query.where(models.Product.store_id == store_id)

    if retailer_id is not None: 
        query = query.where(models.Product.retailer_id == retailer_id)

    if min_price is not None:
        query = query.where(models.Product.price >= min_price)

    if max_price is not None:
        query = query.where(models.Product.price <= max_price)

    query = (
        query.order_by(models.Product.id.desc())
        .offset(skip)
        .limit(limit)
    )

    result = await db.execute(query)
    products = result.scalars().all()

    response = [
        schemas.ProductResponse.model_validate(product).model_dump(mode="json")
        for product in products
    ]

    await set_cached(redis_client, cache_key, response)
    return response


@router.get("/mine", response_model=list[schemas.ProductResponse])
async def get_my_products(
    user=Depends(require_roles("admin", "retailer")),
    db: AsyncSession = Depends(get_db)
):
    query = (
        select(models.Product)
        .options(
            selectinload(models.Product.category),
            selectinload(models.Product.store)
        )
        .order_by(models.Product.id.desc())
    )

    if "admin" not in user["roles"]:
        query = query.where(models.Product.retailer_id == user["sub"])

    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{product_id}", response_model=schemas.ProductResponse)
async def get_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    redis_client: Redis = Depends(get_redis)
):
    cache_key = f"{CACHE_PREFIX}:detail:{product_id}"

    cached = await get_cached(redis_client, cache_key)
    if cached is not None:
        return cached

    product = await get_product_or_404(db, product_id)

    response = schemas.ProductResponse.model_validate(product).model_dump(
        mode="json"
    )
    await set_cached(redis_client, cache_key, response)
    return response


@router.post("/", response_model=schemas.ProductResponse, status_code=status.HTTP_201_CREATED)
async def create_product(
    product: schemas.ProductCreate,
    user=Depends(require_roles("admin", "retailer")),
    db: AsyncSession = Depends(get_db),
    redis_client: Redis = Depends(get_redis)
):
    await validate_category(db, product.category_id)

    store_id = None
    if "retailer" in user["roles"]:
        result = await db.execute(select(models.Store).where(models.Store.owner_id == user["sub"]))
        store = result.scalar_one_or_none()
        if not store:
            raise HTTPException(status_code=400, detail="You must create a store before adding products.")
        store_id = store.id

    db_product = models.Product(
        **product.model_dump(),
        retailer_id=user["sub"],
        store_id=store_id
    )
    db.add(db_product)

    try:
        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

    db_product = await get_product_or_404(db, db_product.id)
    await invalidate_product_cache(redis_client)
    
    # Await the async event publish
    await send_event("product_create", {
        "id": db_product.id,
        "name": db_product.name,
        "price": str(db_product.price),
        "stock": db_product.stock,
        "retailer_id": db_product.retailer_id
    })
    
    return db_product


@router.put("/{product_id}", response_model=schemas.ProductResponse)
async def update_product(
    product_id: int,
    product_update: schemas.ProductCreate,
    user=Depends(require_roles("admin", "retailer")),
    db: AsyncSession = Depends(get_db),
    redis_client: Redis = Depends(get_redis)
):
    db_product = await get_product_or_404(db, product_id)
    check_product_permission(db_product, user)

    await validate_category(db, product_update.category_id)

    for key, value in product_update.model_dump().items():
        setattr(db_product, key, value)

    try:
        await db.commit()
    except Exception:
        await db.rollback()
        raise

    db_product = await get_product_or_404(db, product_id)

    await invalidate_product_cache(redis_client)
    await product_event(db_product, "product_edit")

    return db_product


@router.patch("/{product_id}", response_model=schemas.ProductResponse)
async def patch_product(
    product_id: int,
    product_update: schemas.ProductUpdate,
    user=Depends(require_roles("admin", "retailer")),
    db: AsyncSession = Depends(get_db),
    redis_client: Redis = Depends(get_redis)
):
    db_product = await get_product_or_404(db, product_id)
    check_product_permission(db_product, user)

    changes = product_update.model_dump(exclude_unset=True)

    if "category_id" in changes:
        await validate_category(db, changes["category_id"])

    for key, value in changes.items():
        setattr(db_product, key, value)

    try:
        await db.commit()
    except Exception:
        await db.rollback()
        raise

    db_product = await get_product_or_404(db, product_id)

    await invalidate_product_cache(redis_client)
    await product_event(db_product, "product_edit")

    return db_product


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: int,
    user=Depends(require_roles("admin", "retailer")),
    db: AsyncSession = Depends(get_db),
    redis_client: Redis = Depends(get_redis)
):
    db_product = await get_product_or_404(db, product_id)
    check_product_permission(db_product, user)

    event_data = {
        "id": db_product.id,
        "retailer_id": db_product.retailer_id
    }

    try:
        await db.delete(db_product)
        await db.commit()
    except Exception:
        await db.rollback()
        raise

    await invalidate_product_cache(redis_client)

    try:
        await send_event("product_delete", event_data)
    except Exception:
        logger.exception("Failed to publish product_delete event")

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/{product_id}/reduce-stock/")
async def reduce_stock(
    product_id: int,
    quantity: int,
    user=Depends(require_roles("admin", "retailer", "user")),
    db: AsyncSession = Depends(get_db),
    redis_client: Redis = Depends(get_redis)
):
    result = await db.execute(select(models.Product).where(models.Product.id == product_id))
    product = result.scalar_one_or_none()
    
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    new_stock = product.stock - quantity
    if new_stock < 0:
        raise HTTPException(status_code=400, detail="Not enough stock")
    
    product.stock = new_stock
    await db.commit()
    await db.refresh(product)
    await invalidate_product_cache(redis_client)

    # Stock Alert Logic
    if product.stock < 5:
        await send_event("low_stock_alert", {
            "product_id": product.id,
            "name": product.name,
            "remaining_stock": product.stock,
            "retailer_id": product.retailer_id
        })

    return {"id": product.id, "new_stock": product.stock}

@router.get("/{store_id}/products", response_model=list[schemas.ProductResponse])
async def get_store_products(
    store_id: int,
    user=Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Product)
        .options(selectinload(models.Product.category))
        .where(models.Product.store_id == store_id)
        .order_by(models.Product.id.desc())
    )
    return result.scalars().all()