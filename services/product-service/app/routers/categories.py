from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from shared.database import get_db
from .. import models, schemas
from ..auth.keycloak import require_roles

router = APIRouter(prefix="/api/categories", tags=["Categories"])


async def get_category_or_404(db: AsyncSession, category_id: int):
    result = await db.execute(
        select(models.Category).where(
            models.Category.id == category_id
        )
    )
    category = result.scalar_one_or_none()

    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")

    return category


async def validate_parent(
    db: AsyncSession,
    parent_id: int,
    category_id: int = None
):
    if category_id is not None and parent_id == category_id:
        raise HTTPException(
            status_code=400,
            detail="Category cannot be its own parent"
        )

    await get_category_or_404(db, parent_id)


@router.post("/", response_model=schemas.CategoryResponse, status_code=201)
async def create_category(
    category: schemas.CategoryCreate,
    user=Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db)
):
    if category.parent_id is not None:
        result = await db.execute(
            select(models.Category).where(
                models.Category.id == category.parent_id
            )
        )

        if result.scalar_one_or_none() is None:
            raise HTTPException(
                status_code=400,
                detail="Parent category not found"
            )

    db_category = models.Category(**category.model_dump())
    db.add(db_category)

    try:
        await db.commit()
        await db.refresh(db_category)
    except Exception:
        await db.rollback()
        raise

    return db_category


@router.get("/", response_model=list[schemas.CategoryResponse])
async def get_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(models.Category).order_by(models.Category.id)
    )
    return result.scalars().all()


@router.get("/{category_id}", response_model=schemas.CategoryResponse)
async def get_category(
    category_id: int,
    db: AsyncSession = Depends(get_db)
):
    return await get_category_or_404(db, category_id)


@router.put("/{category_id}", response_model=schemas.CategoryResponse)
async def update_category(
    category_id: int,
    category_update: schemas.CategoryUpdate,
    user=Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db)
):
    db_category = await get_category_or_404(db, category_id)

    changes = category_update.model_dump(exclude_unset=True)

    if "parent_id" in changes and changes["parent_id"] is not None:
        await validate_parent(db, changes["parent_id"], category_id)

    for key, value in changes.items():
        setattr(db_category, key, value)

    try:
        await db.commit()
        await db.refresh(db_category)
    except Exception:
        await db.rollback()
        raise

    return db_category


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: int,
    user=Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db)
):
    db_category = await get_category_or_404(db, category_id)

    # Detach references so the foreign keys do not block deletion.
    await db.execute(
        update(models.Product)
        .where(models.Product.category_id == category_id)
        .values(category_id=None)
    )
    await db.execute(
        update(models.Category)
        .where(models.Category.parent_id == category_id)
        .values(parent_id=None)
    )

    try:
        await db.delete(db_category)
        await db.commit()
    except Exception:
        await db.rollback()
        raise

    return Response(status_code=status.HTTP_204_NO_CONTENT)
