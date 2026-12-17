from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class TrackingEventBase(BaseModel):
    status: str = Field(min_length=2, max_length=50)
    location: Optional[str] = None
    description: Optional[str] = None

class TrackingEventCreate(TrackingEventBase):
    pass

class TrackingEventResponse(TrackingEventBase):
    id: int
    order_id: int
    timestamp: datetime
    created_by: Optional[str] = None

    class Config:
        from_attributes = True