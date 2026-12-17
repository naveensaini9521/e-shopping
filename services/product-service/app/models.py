from sqlalchemy import Column, Integer, String, Numeric, ForeignKey, Boolean, JSON, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from shared.database import Base


class Store(Base):
    __tablename__ = "stores"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, unique=True)
    description = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    
    # Keycloak user ID of the owner
    owner_id = Column(String(255), nullable=False, unique=True, index=True)
    
    products = relationship("Product", back_populates="store")

class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, index=True)
    parent_id = Column(Integer, ForeignKey("categories.id"), nullable=True)

    parent = relationship(
        "Category",
        remote_side=[id],
        back_populates="children"
    )
    children = relationship(
        "Category",
        back_populates="parent"
    )


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    description = Column(String, nullable=True)
    images = Column(JSON, default=list)
    price = Column(Numeric(12, 2), nullable=False)
    stock = Column(Integer, default=0, nullable=False)
    
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    category = relationship("Category")
    
    # Link to the Store
    store_id = Column(Integer, ForeignKey("stores.id"), nullable=False, index=True)
    store = relationship("Store", back_populates="products")
    
    # Keep retailer_id for quick lookup, but store_id is now the source of truth
    retailer_id = Column(String(255), nullable=False, index=True)
    
class Review(Base):
    __tablename__ = "reviews"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    user_id = Column(String(255), nullable=False)
    rating = Column(Integer, nullable=False) # 1-5
    comment = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())