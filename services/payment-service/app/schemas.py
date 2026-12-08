from pydantic import BaseModel
from decimal import Decimal
from datetime import datetime

class PaymentCreate(BaseModel):
    order_id: int
    amount: Decimal
    payment_method: str = "card"

class PaymentResponse(BaseModel):
    id: int
    order_id: int
    user_id: str
    amount: Decimal
    status: str
    payment_method: str
    created_at: datetime

    class Config:
        from_attributes = True