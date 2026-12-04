from sqlalchemy import Column, Integer, String, Numeric, ForeignKey
from sqlalchemy.orm import relationship

from shared.database import Base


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
    price = Column(Numeric(12, 2), nullable=False)
    stock = Column(Integer, default=0, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)

    # Keycloak user ID of the retailer. NULL means platform-owned.
    retailer_id = Column(String(255), nullable=True, index=True)

    category = relationship("Category")
