from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from ..core.database import get_db
from .. import models, schemas
from ..auth.keycloak import require_roles

router = APIRouter(prefix="/api/tracking", tags=["Tracking"])

# 1. Add a new tracking event (Admin/Retailer Only)
@router.post("/{order_id}", response_model=schemas.TrackingEventResponse, status_code=status.HTTP_201_CREATED)
async def add_tracking_event(
    order_id: int,
    event: schemas.TrackingEventCreate,
    user=Depends(require_roles("admin", "retailer")),
    db: AsyncSession = Depends(get_db)
):
    db_event = models.TrackingEvent(
        order_id=order_id,
        status=event.status,
        location=event.location,
        description=event.description,
        created_by=user["sub"]
    )
    db.add(db_event)
    await db.commit()
    await db.refresh(db_event)
    return db_event

# 2. Get tracking history for an order (Any logged-in user)
@router.get("/{order_id}", response_model=list[schemas.TrackingEventResponse])
async def get_tracking_events(
    order_id: int,
    user=Depends(require_roles("admin", "retailer", "user")),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(models.TrackingEvent)
        .where(models.TrackingEvent.order_id == order_id)
        .order_by(models.TrackingEvent.timestamp.desc())
    )
    return result.scalars().all()