from sqlalchemy import Column, Integer, String, Numeric, DateTime
from sqlalchemy.sql import func
from .core.database import Base

class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, index=True, nullable=False)
    user_id = Column(String(255), index=True, nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    status = Column(String, default="pending") # pending, completed, failed
    payment_method = Column(String, default="card")
    created_at = Column(DateTime(timezone=True), server_default=func.now())