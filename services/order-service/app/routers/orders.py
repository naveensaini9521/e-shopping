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
from ..auth.keycloak import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/orders", tags=["Orders"])

CART_SERVICE_URL = "http://cart-service:5001/api/cart"
PRODUCT_SERVICE_URL = "http://product-service:5006/api/products"


async def update_product_stock(items: list, token: str, reverse: bool = False):
    """Reduces stock (or restores it if reverse=True)."""
    async with httpx.AsyncClient() as client:
        for item in items:
            qty = -item["quantity"] if reverse else item["quantity"]
            try:
                headers = {"Authorization": f"Bearer {token}"}
                res = await client.patch(
                    f"{PRODUCT_SERVICE_URL}/{item['product_id']}/reduce-stock/?quantity={qty}",
                    headers=headers,
                    timeout=5.0,
                )
                if res.status_code != 200:
                    logger.warning(
                        f"Stock update failed for product {item['product_id']}: {res.text}"
                    )
            except httpx.RequestError as e:
                logger.error(f"Product Service unreachable: {e}")


@router.post("/", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    order_data: OrderCreate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
    authorization: str = Header(..., alias="Authorization"),
):
    async with httpx.AsyncClient() as client:
        try:
            headers = {"Authorization": authorization}
            cart_res = await client.get(
                f"{CART_SERVICE_URL}/", headers=headers, timeout=10.0
            )
            if cart_res.status_code != 200:
                raise HTTPException(status_code=400, detail="Could not fetch cart")
            cart_data = cart_res.json()
            if not cart_data.get("items") or len(cart_data["items"]) == 0:
                raise HTTPException(status_code=400, detail="Cart is empty")
        except httpx.RequestError:
            raise HTTPException(status_code=503, detail="Cart service unavailable")

    total_amount = sum(
        Decimal(str(item["price"])) * item["quantity"]
        for item in cart_data["items"]
    )

    db_order = Order(
        user_id=user_id,
        total_amount=total_amount,
        shipping_address=order_data.shipping_address,
        status="pending",
    )
    db.add(db_order)
    await db.flush()

    ordered_items = []
    for item in cart_data["items"]:
        db_item = OrderItem(
            order_id=db_order.id,
            product_id=item["product_id"],
            product_name=item.get("product_name", f"Product #{item['product_id']}"),
            quantity=item["quantity"],
            price=Decimal(str(item["price"])),
        )
        db.add(db_item)
        ordered_items.append(
            {"product_id": item["product_id"], "quantity": item["quantity"]}
        )

    await db.commit()

    token = authorization.replace("Bearer ", "")
    async with httpx.AsyncClient() as client:
        try:
            await client.delete(
                f"{CART_SERVICE_URL}/clear",
                headers={"Authorization": authorization},
                timeout=5.0,
            )
        except httpx.RequestError:
            logger.warning("Failed to clear cart after order creation")

    await update_product_stock(ordered_items, token, reverse=False)

    publish_event(
        "order_created",
        {
            "order_id": db_order.id,
            "user_id": user_id,
            "total_amount": str(total_amount),
            "item_count": len(ordered_items),
        },
    )

    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == db_order.id)
    )
    return result.scalar_one()


@router.get("/", response_model=list[OrderResponse])
async def get_my_orders(
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.user_id == user_id)
        .order_by(Order.id.desc())
    )
    return result.scalars().all()


@router.post("/{order_id}/cancel/")
async def cancel_order(
    order_id: int,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
    authorization: str = Header(..., alias="Authorization"),
):
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id, Order.user_id == user_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status == "delivered":
        raise HTTPException(status_code=400, detail="Cannot cancel delivered order")
    if order.status == "cancelled":
        raise HTTPException(status_code=400, detail="Order already cancelled")

    restore_items = [
        {"product_id": item.product_id, "quantity": item.quantity}
        for item in order.items
    ]
    token = authorization.replace("Bearer ", "")
    await update_product_stock(restore_items, token, reverse=True)

    order.status = "cancelled"
    await db.commit()

    publish_event(
        "order_cancelled", {"order_id": order.id, "user_id": user_id}
    )
    return {"message": f"Order {order_id} cancelled successfully"}


@router.get("/store/my-sales/")
async def get_store_sales(
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    authorization: str = Header(..., alias="Authorization"),
):
    """
    - Admin: returns all orders.
    - Retailer: returns orders containing products they own.
    """
    roles = user.get("roles", [])
    is_admin = "admin" in roles

    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .order_by(Order.id.desc())
    )
    all_orders = result.scalars().all()

    if is_admin:
        return [
            {
                "id": o.id,
                "user_id": o.user_id,
                "total_amount": float(o.total_amount),
                "status": o.status,
                "created_at": o.created_at.isoformat(),
                "shipping_address": o.shipping_address,
                "items": [
                    {
                        "product_id": i.product_id,
                        "product_name": i.product_name,
                        "quantity": i.quantity,
                        "price": float(i.price),
                    }
                    for i in o.items
                ],
            }
            for o in all_orders
        ]

    token = authorization.replace("Bearer ", "")
    my_product_ids: list[int] = []
    async with httpx.AsyncClient() as client:
        try:
            res = await client.get(
                f"{PRODUCT_SERVICE_URL}/mine",
                headers={"Authorization": f"Bearer {token}"},
                timeout=5.0,
            )
            if res.status_code == 200:
                my_product_ids = [p["id"] for p in res.json()]
        except httpx.RequestError:
            logger.error("Could not reach product service to verify ownership")

    filtered = []
    for o in all_orders:
        seller_items = [
            i for i in o.items if i.product_id in my_product_ids
        ]
        if seller_items:
            filtered.append(
                {
                    "id": o.id,
                    "user_id": o.user_id,
                    "total_amount": float(o.total_amount),
                    "status": o.status,
                    "created_at": o.created_at.isoformat(),
                    "shipping_address": o.shipping_address,
                    "items": [
                        {
                            "product_id": i.product_id,
                            "product_name": i.product_name,
                            "quantity": i.quantity,
                            "price": float(i.price),
                        }
                        for i in seller_items
                    ],
                }
            )
    return filtered


@router.put("/{order_id}/status/")
async def update_order_status(
    order_id: int,
    status: str,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Order).where(Order.id == order_id))
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    roles = user.get("roles", [])
    is_admin = "admin" in roles
    is_retailer = "retailer" in roles
    is_owner = order.user_id == user.get("sub")

    if not is_admin and not is_retailer and not is_owner:
        raise HTTPException(
            status_code=403, detail="Not allowed to update this order"
        )

    order.status = status
    await db.commit()
    await db.refresh(order)
    return {"message": f"Order {order_id} status updated to {status}"}


@router.post("/{order_id}/tracking/")
async def update_tracking(
    order_id: int,
    tracking: dict,
    db: AsyncSession = Depends(get_db),
):
    status_val = tracking.get("status")
    if status_val:
        result = await db.execute(select(Order).where(Order.id == order_id))
        order = result.scalar_one_or_none()
        if order:
            order.status = status_val.lower()
            await db.commit()
    return {"message": "Tracking updated"}