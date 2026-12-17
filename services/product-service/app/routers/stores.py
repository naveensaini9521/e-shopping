# services/product-service/app/routers/stores.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from shared.database import get_db
from .. import models, schemas
from ..auth.keycloak import require_roles

router = APIRouter(prefix="/api/stores", tags=["Stores"])


@router.post("/", response_model=schemas.StoreResponse, status_code=status.HTTP_201_CREATED)
async def create_store(
    store: schemas.StoreCreate,
    user=Depends(require_roles("retailer", "admin")),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Store).where(models.Store.owner_id == user["sub"])
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="You already have a registered store")

    new_store = models.Store(
        name=store.name,
        description=store.description,
        owner_id=user["sub"]
    )
    db.add(new_store)
    await db.commit()
    await db.refresh(new_store)
    return new_store


@router.get("/me", response_model=schemas.StoreResponse)
async def get_my_store(
    user=Depends(require_roles("retailer", "admin")),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Store).where(models.Store.owner_id == user["sub"])
    )
    store = result.scalar_one_or_none()
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    return store


@router.get("/", response_model=list[schemas.StoreResponse])
async def get_all_stores(
    user=Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.Store).order_by(models.Store.id))
    return result.scalars().all()


@router.get("/{store_id}", response_model=schemas.StoreResponse)
async def get_store(store_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(models.Store).where(models.Store.id == store_id)
    )
    store = result.scalar_one_or_none()
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    return store


@router.get("/{store_id}/products", response_model=list[schemas.ProductResponse])
async def get_store_products(
    store_id: int,
    user=Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db)
):
    store_res = await db.execute(
        select(models.Store).where(models.Store.id == store_id)
    )
    if store_res.scalar_one_or_none() is None:
        raise HTTPException(status_code=404, detail="Store not found")

    result = await db.execute(
        select(models.Product)
        .options(selectinload(models.Product.category))
        .where(models.Product.store_id == store_id)
        .order_by(models.Product.id.desc())
    )
    return result.scalars().all()


@router.put("/me", response_model=schemas.StoreResponse)
async def update_my_store(
    store_update: schemas.StoreCreate,
    user=Depends(require_roles("retailer", "admin")),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Store).where(models.Store.owner_id == user["sub"])
    )
    db_store = result.scalar_one_or_none()
    if not db_store:
        raise HTTPException(status_code=404, detail="Store not found")

    db_store.name = store_update.name
    db_store.description = store_update.description

    try:
        await db.commit()
        await db.refresh(db_store)
    except Exception:
        await db.rollback()
        raise

    return db_store


@router.delete("/{store_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_store(
    store_id: int,
    user=Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.Store).where(models.Store.id == store_id)
    )
    store = result.scalar_one_or_none()
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")

    # Detach products so foreign keys don't block deletion
    await db.execute(
        update(models.Product)
        .where(models.Product.store_id == store_id)
        .values(store_id=None)
    )

    await db.delete(store)
    await db.commit()
    return None