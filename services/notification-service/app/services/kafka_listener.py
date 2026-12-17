# services/notification-service/app/services/kafka_listener.py
import json
import asyncio
import logging
from kafka import KafkaConsumer
from . import email_service
from ..core import config

logger = logging.getLogger(__name__)

def start_kafka_consumer():
    consumer = KafkaConsumer(
        "order_created",
        "low_stock_alert", 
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
                user_email = "customer@example.com"
                asyncio.run(email_service.send_order_confirmation(user_email, order_id))
                
            elif message.topic == "low_stock_alert":
                product_name = event.get("name")
                stock = event.get("remaining_stock")
                retailer_email = "retailer@example.com"
                asyncio.run(email_service.send_low_stock_warning(retailer_email, product_name, stock))
                
        except Exception as e:
            logger.error(f"Error processing Kafka message: {e}")