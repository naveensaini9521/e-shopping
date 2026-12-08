# services/search-service/app/kafka_listener.py
import json
import logging
import meilisearch
from kafka import KafkaConsumer
import os

logger = logging.getLogger(__name__)

MEILI_URL = os.getenv("MEILI_URL", "http://meilisearch:7700")
MEILI_KEY = os.getenv("MEILI_MASTER_KEY", "")
client = meilisearch.Client(MEILI_URL, MEILI_KEY)
index = client.index("products")

def start_kafka_listener():
    logger.info("Search Service Kafka listener started...")
    
    consumer = KafkaConsumer(
        "product_create", "product_edit", "product_delete",
        bootstrap_servers="kafka:9092",
        value_deserializer=lambda x: json.loads(x.decode("utf-8")),
        group_id="search-service-group",
        auto_offset_reset="earliest"
    )

    for msg in consumer:
        try:
            data = msg.value
            if msg.topic == "product_delete":
                index.delete_document(data["id"])
                logger.info(f"Deleted product {data['id']} from Meilisearch")
            else:
                # Add or update product
                index.add_documents([{
                    "id": data["id"],
                    "name": data["name"],
                    "price": float(data["price"]),
                    "description": data.get("description", ""),
                    "category_id": data.get("category_id")
                }])
                logger.info(f"Indexed product {data['id']} from {msg.topic}")
        except Exception as e:
            logger.error(f"Error processing message: {e}")