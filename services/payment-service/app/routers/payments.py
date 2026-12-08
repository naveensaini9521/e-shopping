# services/payment-service/app/routers/payments.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from ..core.database import get_db
from ..core.security import get_current_user_id
from ..models import Payment
from ..schemas import PaymentCreate, PaymentResponse

router = APIRouter(prefix="/api/payments", tags=["Payments"])

@router.post("/", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
async def create_payment(
    payment_data: PaymentCreate,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    db_payment = Payment(
        order_id=payment_data.order_id,
        user_id=user_id,
        amount=payment_data.amount,
        payment_method=payment_data.payment_method,
        status="pending"
    )
    db.add(db_payment)
    await db.commit()
    await db.refresh(db_payment)
    return db_payment

@router.post("/{payment_id}/process/", response_model=PaymentResponse)
async def process_payment(
    payment_id: int,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Payment).where(Payment.id == payment_id, Payment.user_id == user_id)
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    if payment.status == "completed":
        raise HTTPException(status_code=400, detail="Payment already processed")
    
    # Simulate payment processing (all succeed)
    payment.status = "completed"
    await db.commit()
    await db.refresh(payment)
    return payment

@router.post("/{payment_id}/refund/", response_model=PaymentResponse)
async def refund_payment(
    payment_id: int,
    user_id: str = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Payment).where(Payment.id == payment_id, Payment.user_id == user_id)
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status != "completed":
        raise HTTPException(status_code=400, detail="Only completed payments can be refunded")
    
    payment.status = "refunded"
    await db.commit()
    await db.refresh(payment)
    return payment