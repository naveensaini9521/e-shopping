# services/order-service/app/kafka.py
import json
import os
import logging
from kafka import KafkaProducer

logger = logging.getLogger(__name__)

KAFKA_BOOTSTRAP_SERVERS = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")

_producer = None

def get_producer() -> KafkaProducer:
    global _producer
    if _producer is None:
        try:
            _producer = KafkaProducer(
                bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
                value_serializer=lambda v: json.dumps(v).encode('utf-8'),
                retries=3,
                acks='all'
            )
        except Exception as e:
            logger.error(f"Failed to connect to Kafka: {e}")
            return None
    return _producer

def publish_event(topic: str, data: dict):
    producer = get_producer()
    if not producer:
        logger.warning(f"Kafka unavailable - skipping event: {topic}")
        return

    try:
        producer.send(topic, data)
        producer.flush()
        logger.info(f"Published event to {topic}: {data}")
    except Exception as e:
        logger.error(f"Failed to publish to {topic}: {e}")

def close_producer():
    global _producer
    if _producer:
        _producer.close()
        _producer = None