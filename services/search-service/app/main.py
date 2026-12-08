# services/search-service/app/main.py
import os
import logging
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI
import meilisearch
from .kafka_listener import start_kafka_listener
from .routers import search

logger = logging.getLogger(__name__)

MEILI_URL = os.getenv("MEILI_URL", "http://meilisearch:7700")
MEILI_KEY = os.getenv("MEILI_MASTER_KEY", "")

def setup_meilisearch():
    """Ensure the index and its settings are configured correctly."""
    client = meilisearch.Client(MEILI_URL, MEILI_KEY)
    try:
        # Create index if it doesn't exist
        client.create_index("products", {"primaryKey": "id"})
    except Exception:
        pass # Index likely already exists
    
    index = client.index("products")
    index.update_searchable_attributes(["name", "description"])
    index.update_filterable_attributes(["category_id", "price"])
    index.update_sortable_attributes(["price"])
    logger.info("Meilisearch index 'products' configured.")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    setup_meilisearch()
    
    # Start Kafka listener in the background
    thread = threading.Thread(target=start_kafka_listener, daemon=True)
    thread.start()
    logger.info("Kafka listener thread started.")
    
    yield
    
    # Shutdown
    logger.info("Search Service shutting down.")

app = FastAPI(title="Search Service", lifespan=lifespan)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "search-service"}

# Include modular routes
app.include_router(search.router)