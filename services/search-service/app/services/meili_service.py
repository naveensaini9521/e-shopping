# services/search-service/app/services/kafka_listener.py
import json
import logging
from kafka import KafkaConsumer
from . import meili_service
from ..core import config

logger = logging.getLogger(__name__)

def start_kafka_listener():
    consumer = KafkaConsumer(
        "product_create",
        "product_edit",
        "product_delete",
        bootstrap_servers=config.KAFKA_BROKER,
        value_deserializer=lambda x: json.loads(x.decode("utf-8")),
        auto_offset_reset="earliest",
        enable_auto_commit=True,
        group_id="search-group",
    )
    
    logger.info("Search Service Kafka listener started...")
    for message in consumer:
        try:
            event = message.value
            topic = message.topic
            logger.info(f"Received {topic}: {event}")
            
            if topic in ["product_create", "product_edit"]:
                meili_service.add_or_update_product(event)
            elif topic == "product_delete":
                meili_service.delete_product(event["id"])
                
        except Exception as e:
            logger.error(f"Error processing Kafka message: {e}")