# services/product-service/app/routers/reviews.py
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from shared.database import get_db
from .. import models, schemas
from ..auth.keycloak import require_roles

router = APIRouter(prefix="/api/reviews", tags=["Reviews"])

@router.post("/{product_id}", response_model=schemas.ReviewResponse)
async def add_review(
    product_id: int,
    review: schemas.ReviewCreate,
    user=Depends(require_roles("user", "admin")),
    db: AsyncSession = Depends(get_db)
):
    db_review = models.Review(
        product_id=product_id,
        user_id=user["sub"],
        rating=review.rating,
        comment=review.comment
    )
    db.add(db_review)
    await db.commit()
    await db.refresh(db_review)
    return db_review

@router.get("/{product_id}", response_model=list[schemas.ReviewResponse])
async def get_reviews(product_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(models.Review)
        .where(models.Review.product_id == product_id)
        .order_by(models.Review.id.desc())
    )
    return result.scalars().all()