# services/notification-service/app/main.py
import logging
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI
from .services.kafka_listener import start_kafka_consumer

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start the synchronous Kafka consumer in a background thread
    thread = threading.Thread(target=start_kafka_consumer, daemon=True)
    thread.start()
    logger.info("Notification Service started. Kafka listener running.")
    
    yield
    
    logger.info("Notification Service shutting down.")

app = FastAPI(title="Notification Service", lifespan=lifespan)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "notification-service"}