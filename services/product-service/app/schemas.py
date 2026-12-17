from decimal import Decimal
from typing import Annotated, Optional, List

from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime


class CategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    parent_id: Optional[int] = Field(default=None, gt=0)


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    parent_id: Optional[int] = Field(default=None, gt=0)


class CategoryResponse(CategoryBase):
    id: int

    model_config = ConfigDict(from_attributes=True)

class StoreBase(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: Optional[str] = None

class StoreCreate(StoreBase):
    pass

class StoreResponse(StoreBase):
    id: int
    owner_id: str
    is_active: bool
    model_config = ConfigDict(from_attributes=True)

class ProductBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    price: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    stock: int = Field(default=0, ge=0)
    category_id: Optional[int] = Field(default=None, gt=0)
    images: List[str] = Field(default_factory=list)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    price: Optional[Annotated[
        Decimal,
        Field(gt=0, max_digits=12, decimal_places=2)
    ]] = None
    stock: Optional[int] = Field(default=None, ge=0)
    category_id: Optional[int] = Field(default=None, gt=0)
    images: Optional[List[str]] = None


class ProductResponse(ProductBase):
    id: int
    retailer_id: Optional[str] = None
    retailer_name: Optional[str] = "Vendor" # Add this
    category: Optional[CategoryResponse] = None

    model_config = ConfigDict(from_attributes=True)
    
class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = None

class ReviewResponse(ReviewCreate):
    id: int
    product_id: int
    user_id: str
    created_at: datetime

    class Config:
        from_attributes = True