from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from .core.database import Base
import datetime

class TrackingEvent(Base):
    __tablename__ = "tracking_events"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, nullable=False, index=True)
    status = Column(String(50), nullable=False) # e.g., PENDING, SHIPPED, DELIVERED
    location = Column(String(255), nullable=True) # e.g., "Mumbai Hub"
    description = Column(String(255), nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    
    # Keycloak user ID of the person/system who created this event
    created_by = Column(String(255), nullable=True)