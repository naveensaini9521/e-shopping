# services/tracking-service/app/kafka_listener.py
import json
import asyncio
import logging
from kafka import KafkaConsumer
from .core.database import AsyncSessionLocal, engine
from .models import TrackingEvent
from sqlalchemy import select

logger = logging.getLogger(__name__)

KAFKA_BROKER = "kafka:9092"


def start_kafka_listener():
    logger.info("Tracking Service Kafka listener started...")
    consumer = KafkaConsumer(
        "order_created",
        bootstrap_servers=KAFKA_BROKER,
        value_deserializer=lambda x: json.loads(x.decode("utf-8")),
        group_id="tracking-service-group",
        auto_offset_reset="earliest",
    )

    for msg in consumer:
        try:
            event = msg.value
            order_id = event.get("order_id")

            if order_id:
                asyncio.run(create_initial_tracking(order_id))
        except Exception as e:
            logger.error(f"Error in tracking listener: {e}")
        finally:
            try:
                asyncio.run(engine.dispose())
            except Exception:
                pass


async def create_initial_tracking(order_id: int):
    try:
        async with AsyncSessionLocal() as db:
            existing = await db.execute(
                select(TrackingEvent).where(TrackingEvent.order_id == order_id)
            )
            if existing.scalar_one_or_none():
                return

            db_event = TrackingEvent(
                order_id=order_id,
                status="PENDING",
                location="Warehouse",
                description="Order received and awaiting processing",
                created_by="system",
            )
            db.add(db_event)
            await db.commit()
            logger.info(f"Created initial tracking for order {order_id}")
    except Exception as e:
        logger.error(f"Failed to create tracking for order {order_id}: {e}")