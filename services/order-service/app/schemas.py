
from pydantic import BaseModel, Field
from decimal import Decimal
from typing import List
from datetime import datetime


class OrderItemCreate(BaseModel):
    product_id: int
    product_name: str
    quantity: int = Field(gt=0)
    price: Decimal = Field(gt=0)


class OrderCreate(BaseModel):
    shipping_address: str
    # items: List[OrderItemCreate] = Field(min_length=1)


class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    product_name: str
    quantity: int
    price: Decimal

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    id: int
    user_id: str
    total_amount: Decimal
    shipping_address: str
    status: str
    created_at: datetime
    items: List[OrderItemResponse]

    class Config:
        from_attributes = True
