# services/notification-service/app/services/email_service.py
import logging
import aiosmtplib
from email.message import EmailMessage
from ..core import config

logger = logging.getLogger(__name__)

async def send_order_confirmation(to_email: str, order_id: int):
    """Constructs and sends an order confirmation email."""
    subject = f"Order Confirmation #{order_id}"
    body = f"Thank you for your order!\n\nYour order ID is #{order_id}."

    message = EmailMessage()
    message["From"] = config.FROM_EMAIL
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)

    try:
        await aiosmtplib.send(
            message,
            hostname=config.SMTP_HOST,
            port=config.SMTP_PORT,
            use_tls=False,
        )
        logger.info(f"✅ Email successfully sent to {to_email} for Order #{order_id}")
    except Exception as e:
        logger.error(f"❌ Failed to send email to {to_email}: {e}")