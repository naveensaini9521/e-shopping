# services/search-service/app/kafka_listener.py
import json
import logging
import os
import meilisearch
from kafka import KafkaConsumer

logger = logging.getLogger(__name__)

KAFKA_BROKER = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")
MEILI_URL = os.getenv("MEILI_URL", "http://meilisearch:7700")
MEILI_KEY = os.getenv("MEILI_MASTER_KEY", "")

def start_kafka_listener():
    client = meilisearch.Client(MEILI_URL, MEILI_KEY)
    index = client.index("products")
    
    consumer = KafkaConsumer(
        "product_create",
        "product_edit",
        "product_delete",
        bootstrap_servers=KAFKA_BROKER,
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
                index.add_documents([event])
            elif topic == "product_delete":
                index.delete_document(event["id"])
                
        except Exception as e:
            logger.error(f"Error processing Kafka message: {e}")