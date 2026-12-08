import json
import asyncio
import logging
import aiosmtplib
from email.message import EmailMessage
from kafka import KafkaConsumer

logger = logging.getLogger(__name__)

KAFKA_BROKER = "kafka:9092"
SMTP_HOST = "mailhog"
SMTP_PORT = 1025
FROM_EMAIL = "noreply@shopping-mart.local"

def get_consumer():
    return KafkaConsumer(
        "order_created",
        bootstrap_servers=KAFKA_BROKER,
        value_deserializer=lambda x: json.loads(x.decode("utf-8")),
        auto_offset_reset="earliest",
        enable_auto_commit=True,
        group_id="notification-group",
    )

async def send_email_async(to_email: str, subject: str, body: str):
    message = EmailMessage()
    message["From"] = FROM_EMAIL
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)

    try:
        await aiosmtplib.send(
            message,
            hostname=SMTP_HOST,
            port=SMTP_PORT,
            use_tls=False,
        )
        logger.info(f"✅ Email successfully sent to {to_email}")
    except Exception as e:
        logger.error(f"❌ Failed to send email: {e}")

def start_kafka_consumer():
    """Synchronous function to be run in a thread."""
    consumer = get_consumer()
    logger.info("Notification Service Kafka consumer started...")
    
    # Kafka loops are blocking. This must run in a normal thread,
    # NOT inside an asyncio event loop.
    for message in consumer:
        try:
            event = message.value
            logger.info(f"Received event: {event}")
            
            if message.topic == "order_created":
                order_id = event.get("order_id")
                user_email = "customer@example.com" 
                
                subject = f"Order Confirmation #{order_id}"
                body = f"Thank you for your order!\n\nYour order ID is #{order_id}."
                
                # Create a new event loop just for this email, run it, and close it.
                asyncio.run(send_email_async(user_email, subject, body))
                
        except Exception as e:
            logger.error(f"Error processing Kafka message: {e}")