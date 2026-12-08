from sqlalchemy import Column, Integer, String, Numeric
from ..core.database import Base

class CartItem(Base):
    __tablename__ = "cart_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(255), index=True, nullable=False) 
    product_id = Column(Integer, nullable=False)
    quantity = Column(Integer, default=1)
    price = Column(Numeric(12, 2), nullable=False)