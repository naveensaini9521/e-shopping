# services/notification-service/app/services/kafka_listener.py
import json
import asyncio
import logging
from kafka import KafkaConsumer
from . import email_service
from ..core import config

logger = logging.getLogger(__name__)

def start_kafka_consumer():
    """Synchronous function to be run in a background thread."""
    consumer = KafkaConsumer(
        "order_created",
        bootstrap_servers=config.KAFKA_BROKER,
        value_deserializer=lambda x: json.loads(x.decode("utf-8")),
        auto_offset_reset="earliest",
        enable_auto_commit=True,
        group_id=config.KAFKA_GROUP_ID,
    )
    
    logger.info("Notification Service Kafka consumer started...")
    
    for message in consumer:
        try:
            event = message.value
            logger.info(f"Received event from {message.topic}: {event}")
            
            if message.topic == "order_created":
                order_id = event.get("order_id")
                
                # In a real app, you would fetch the user's email from the DB using `user_id`
                # For now, we hardcode a test email.
                user_email = "customer@example.com" 
                
                # Create a new event loop to run the async email function
                asyncio.run(email_service.send_order_confirmation(user_email, order_id))
                
        except Exception as e:
            logger.error(f"Error processing Kafka message: {e}")