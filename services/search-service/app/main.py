# services/search-service/app/main.py
import logging
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI
from .services.kafka_listener import start_kafka_listener
from .services import meili_service
from .routers import search

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1. Configure Meilisearch
    meili_service.setup_meilisearch()
    
    # 2. Start Kafka listener in a background thread
    thread = threading.Thread(target=start_kafka_listener, daemon=True)
    thread.start()
    logger.info("Kafka listener thread started.")
    
    yield
    
    logger.info("Search Service shutting down.")

app = FastAPI(title="Search Service", lifespan=lifespan)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "search-service"}

# Include the search router
app.include_router(search.router)