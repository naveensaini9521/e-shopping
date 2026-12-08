# services/order-service/app/routers/orders.py
from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import httpx
from decimal import Decimal
import logging

from ..core.database import get_db
from ..core.security import get_current_user_id
from ..models import Order, OrderItem
from ..schemas import OrderCreate, OrderResponse
from ..kafka import publish_event

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/orders", tags=["Orders"])

CART_SERVICE_URL = "http://cart-service:5001/api/cart"
PRODUCT_SERVICE_URL = "http://product-service:5006/api/products"

# ==========================================
# Helpers
# ==========================================
async def update_product_stock(items: list, token: str, reverse: bool = False):
    """
    Reduces stock (or restores it if reverse=True).
    items is now a list of dicts (not SQLAlchemy objects).
    """
    async with httpx.AsyncClient() as client:
        for item in items:
            qty = -item["quantity"] if reverse else item["quantity"]
            try:
                headers = {"Authorization": f"Bearer {token}"}
                res = await client.patch(
                    f"{PRODUCT_SERVICE_URL}/{item['product_id']}/reduce-stock/?quantity={qty}",
                    headers=headers,
                    timeout=5.0
                )
                if res.status_code != 200:
                    logger.warning(f"Stock update failed for product {item['product_id']}: {res.text}")
            except httpx.RequestError as e:
                logger.error(f"Product Service unreachable: {e}")


@router.post("/", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    order_data: OrderCreate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
    authorization: str = Header(..., alias="Authorization")
):
    # 1. Fetch Cart
    async with httpx.AsyncClient() as client:
        try:
            headers = {"Authorization": authorization}
            cart_res = await client.get(f"{CART_SERVICE_URL}/", headers=headers, timeout=10.0)
            
            if cart_res.status_code != 200:
                raise HTTPException(status_code=400, detail="Could not fetch cart")
                
            cart_data = cart_res.json()
            if not cart_data.get("items") or len(cart_data["items"]) == 0:
                raise HTTPException(status_code=400, detail="Cart is empty")

        except httpx.RequestError:
            raise HTTPException(status_code=503, detail="Cart service unavailable")

    # 2. Calculate Total
    total_amount = sum(Decimal(str(item["price"])) * item["quantity"] for item in cart_data["items"])
    
    # 3. Save Order
    db_order = Order(
        user_id=user_id,
        total_amount=total_amount,
        shipping_address=order_data.shipping_address,
        status="pending"
    )
    db.add(db_order)
    await db.flush()  # Get the order ID

    # 4. Save Order Items
    # Build a plain list of dicts for later use (avoids lazy load issues)
    ordered_items = []
    for item in cart_data["items"]:
        db_item = OrderItem(
            order_id=db_order.id,
            product_id=item["product_id"],
            product_name=item.get("product_name", f"Product #{item['product_id']}"),
            quantity=item["quantity"],
            price=Decimal(str(item["price"]))
        )
        db.add(db_item)
        # Track it so we can reduce stock later without touching db_order.items
        ordered_items.append({
            "product_id": item["product_id"],
            "quantity": item["quantity"]
        })

    await db.commit()

    # 5. Clear Cart
    token = authorization.replace("Bearer ", "")
    async with httpx.AsyncClient() as client:
        try:
            await client.delete(f"{CART_SERVICE_URL}/clear", headers={"Authorization": authorization}, timeout=5.0)
        except httpx.RequestError:
            logger.warning("Failed to clear cart after order creation")

    # 6. Reduce Stock
    # Pass `ordered_items` (list of dicts) instead of `db_order.items`
    await update_product_stock(ordered_items, token, reverse=False)

    # 7. Publish Event
    publish_event("order_created", {
        "order_id": db_order.id,
        "user_id": user_id,
        "total_amount": str(total_amount),
        "item_count": len(ordered_items),
    })

    # 8. Return Order (with eager loading)
    result = await db.execute(
        select(Order).options(selectinload(Order.items)).where(Order.id == db_order.id)
    )
    return result.scalar_one()


@router.get("/", response_model=list[OrderResponse])
async def get_my_orders(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Order).options(selectinload(Order.items)).where(Order.user_id == user_id).order_by(Order.id.desc())
    )
    return result.scalars().all()


@router.post("/{order_id}/cancel/")
async def cancel_order(
    order_id: int,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
    authorization: str = Header(..., alias="Authorization")
):
    # selectinload ensures items are loaded eagerly
    result = await db.execute(
        select(Order).options(selectinload(Order.items)).where(
            Order.id == order_id, Order.user_id == user_id
        )
    )
    order = result.scalar_one_or_none()
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status == "delivered":
        raise HTTPException(status_code=400, detail="Cannot cancel delivered order")
    if order.status == "cancelled":
        raise HTTPException(status_code=400, detail="Order already cancelled")
    
    # Restore stock
    # Convert SQLAlchemy items to dicts safely before restoring
    restore_items = [
        {"product_id": item.product_id, "quantity": item.quantity}
        for item in order.items
    ]
    token = authorization.replace("Bearer ", "")
    await update_product_stock(restore_items, token, reverse=True)
    
    # Update status
    order.status = "cancelled"
    await db.commit()

    # Publish event
    publish_event("order_cancelled", {"order_id": order.id, "user_id": user_id})
    
    return {"message": f"Order {order_id} cancelled successfully"}


@router.put("/{order_id}/status/")
async def update_order_status(
    order_id: int,
    status: str,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(Order).where(Order.id == order_id, Order.user_id == user_id))
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    order.status = status
    await db.commit()
    return {"message": f"Order {order_id} status updated to {status}"}


@router.get("/store/my-sales/")
async def get_store_sales(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
    authorization: str = Header(..., alias="Authorization")
):
    """
    Fetch all orders that contain products belonging to this seller.
    """
    # 1. Fetch all order items
    # (In a massive DB, you would do a smarter query, but this works for now)
    result = await db.execute(
        select(OrderItem).options(selectinload(OrderItem.order))
    )
    all_items = result.scalars().all()

    # 2. Get the unique product IDs from the items
    product_ids = list(set(item.product_id for item in all_items))
    
    if not product_ids:
        return []

    # 3. Ask the Product Service which of these belong to the seller
    token = authorization.replace("Bearer ", "")
    my_product_ids = []
    
    async with httpx.AsyncClient() as client:
        try:
            # Call the product service /mine endpoint
            res = await client.get(
                f"{PRODUCT_SERVICE_URL}/mine",
                headers={"Authorization": f"Bearer {token}"},
                timeout=5.0
            )
            if res.status_code == 200:
                my_products = res.json()
                my_product_ids = [p["id"] for p in my_products]
        except httpx.RequestError:
            logger.error("Could not reach product service to verify ownership")

    # 4. Filter the orders
    my_orders_map = {} # Use dict to prevent duplicate orders
    
    for item in all_items:
        if item.product_id in my_product_ids:
            order = item.order
            # Attach the items to the order object for the response
            if order.id not in my_orders_map:
                # Create a copy of the order to avoid mutating SQLAlchemy objects
                order_dict = {
                    "id": order.id,
                    "user_id": order.user_id,
                    "total_amount": float(order.total_amount),
                    "status": order.status,
                    "created_at": order.created_at.isoformat(),
                    "shipping_address": order.shipping_address,
                    "items": []
                }
                my_orders_map[order.id] = order_dict
            
            # Add the specific item to the order
            my_orders_map[order.id]["items"].append({
                "product_id": item.product_id,
                "product_name": item.product_name,
                "quantity": item.quantity,
                "price": float(item.price)
            })

    # Return sorted by newest first
    return sorted(list(my_orders_map.values()), key=lambda x: x["id"], reverse=True)