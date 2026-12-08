from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from decimal import Decimal
import httpx
import json
from ..core.database import get_db
from ..core.security import get_current_user_id
from ..models.cart import CartItem
from ..schemas.cart import CartItemCreate, CartItemUpdate, CartResponse
from shared.redis.redis_client import get_cache, set_cache, client as redis_client

router = APIRouter(prefix="/api/cart", tags=["Cart"])

@router.get("/", response_model=CartResponse)
async def get_cart(
    user_id: str = Depends(get_current_user_id), 
    db: AsyncSession = Depends(get_db)
):
    # 1. Check Redis Cache
    cache_key = f"cart:{user_id}"
    cached = await get_cache(cache_key)
    if cached:
        return json.loads(cached)

    # 2. Database Query
    result = await db.execute(select(CartItem).where(CartItem.user_id == user_id))
    items = result.scalars().all()
    total = sum(item.price * item.quantity for item in items)
    
    response_data = {
        "items": [
            {
                "id": i.id, "product_id": i.product_id, 
                "quantity": i.quantity, "price": str(i.price)
            } for i in items
        ], 
        "total": str(total)
    }

    # 3. Save to Redis (5 minutes)
    await set_cache(cache_key, json.dumps(response_data), expire_seconds=300)
    return response_data

@router.post("/items")
async def add_to_cart(
    item: CartItemCreate, 
    user_id: str = Depends(get_current_user_id), 
    db: AsyncSession = Depends(get_db)
):
    # 1. Verify product exists and has stock
    async with httpx.AsyncClient() as client:
        try:
            # Call Product Service directly via K8s DNS (port 5005)
            response = await client.get(f"http://product-service:5006/api/products/{item.product_id}")
            
            if response.status_code != 200:
                raise HTTPException(status_code=404, detail="Product not found")
            
            product = response.json()
            
            # Check stock availability
            if product["stock"] < item.quantity:
                raise HTTPException(
                    status_code=400, 
                    detail=f"Not enough stock. Only {product['stock']} left."
                )
                
            # Use the secure price from the database, not the UI
            secure_price = Decimal(str(product["price"]))
            
        except httpx.RequestError:
            raise HTTPException(status_code=503, detail="Product service unavailable")

    # 2. Check if item is already in cart
    result = await db.execute(
        select(CartItem).where(
            CartItem.user_id == user_id, 
            CartItem.product_id == item.product_id
        )
    )
    existing_item = result.scalar_one_or_none()

    # 3. Add or update the cart item
    if existing_item:
        # Check if new total quantity exceeds stock
        new_quantity = existing_item.quantity + item.quantity
        if new_quantity > product["stock"]:
             raise HTTPException(
                status_code=400, 
                detail=f"Cannot add more. You already have {existing_item.quantity} in cart and only {product['stock']} are available."
            )
        existing_item.quantity = new_quantity
        # Update price just in case it changed
        existing_item.price = secure_price
    else:
        new_item = CartItem(
            user_id=user_id, 
            product_id=item.product_id, 
            quantity=item.quantity, 
            price=secure_price 
        )
        db.add(new_item)
    
    await db.commit()
    
    # Invalidate cache
    await redis_client.delete(f"cart:{user_id}")

    return {"message": "Item added successfully"}

@router.put("/items/{item_id}")
async def update_cart_item(
    item_id: int,
    item_update: CartItemUpdate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(CartItem).where(CartItem.id == item_id, CartItem.user_id == user_id)
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    if item_update.quantity <= 0:
        await db.delete(item)
    else:
        item.quantity = item_update.quantity
    
    await db.commit()
    
    # Invalidate Cache
    await redis_client.delete(f"cart:{user_id}")
    return {"message": "Item updated successfully"}

@router.delete("/items/{item_id}")
async def remove_item(
    item_id: int, 
    user_id: str = Depends(get_current_user_id), 
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(CartItem).where(CartItem.id == item_id, CartItem.user_id == user_id)
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    await db.delete(item)
    await db.commit()

    # Invalidate Cache
    await redis_client.delete(f"cart:{user_id}")

    return {"message": "Item removed"}

@router.delete("/clear")
async def clear_cart(
    user_id: str = Depends(get_current_user_id), 
    db: AsyncSession = Depends(get_db)
):
    await db.execute(delete(CartItem).where(CartItem.user_id == user_id))
    await db.commit()
    
    # Invalidate Cache
    await redis_client.delete(f"cart:{user_id}")
    return {"message": "Cart cleared successfully"}