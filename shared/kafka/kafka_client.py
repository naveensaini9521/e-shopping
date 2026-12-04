import os
import json
import logging
import asyncio

from aiokafka import AIOKafkaProducer, AIOKafkaConsumer

logger = logging.getLogger(__name__)

KAFKA_BOOTSTRAP_SERVERS = os.getenv(
    "KAFKA_BOOTSTRAP_SERVERS",
    "kafka:9092"
)

_producer = None
_producer_lock = asyncio.Lock()


async def get_kafka_producer():
    global _producer

    async with _producer_lock:
        if _producer is not None:
            return _producer

        producer = AIOKafkaProducer(
            bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
            value_serializer=lambda value: json.dumps(value).encode("utf-8"),
            acks="all",
            retry_backoff_ms=500,
        )

        try:
            await producer.start()
            _producer = producer
            return _producer
        except Exception:
            logger.exception("Kafka producer could not connect")
            try:
                await producer.stop()
            except Exception:
                pass
            return None


async def send_event(topic: str, event_data: dict):
    try:
        producer = await get_kafka_producer()
    except Exception:
        logger.exception("Kafka producer setup failed; dropping event: %s", topic)
        return

    if producer is None:
        logger.warning("Skipping Kafka event; broker unavailable: %s", topic)
        return

    try:
        await producer.send_and_wait(topic, event_data)
        logger.info("Event published to %s", topic)
    except Exception:
        logger.exception("Failed to publish Kafka event: %s", topic)


async def close_kafka_producer():
    global _producer

    async with _producer_lock:
        if _producer is not None:
            await _producer.stop()
            _producer = None


def get_kafka_consumer(topic: str, group_id: str):
    """Return an async consumer. The caller must await consumer.start()."""
    return AIOKafkaConsumer(
        topic,
        bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
        group_id=group_id,
        auto_offset_reset="earliest",
        value_deserializer=lambda message: json.loads(
            message.decode("utf-8")
        ),
    )
