import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from shared.database import engine
from shared.redis.redis_client import close_redis
from shared.kafka.kafka_client import close_kafka_producer

from .database import init_db
from .routers import products, categories, stores, reviews

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    logger.info("Product Service started")

    yield

    await close_kafka_producer()
    await close_redis()
    await engine.dispose()

    logger.info("Product Service stopped")


app = FastAPI(
    title="Product Service",
    lifespan=lifespan,
)


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "product-service"
    }


app.include_router(products.router)
app.include_router(categories.router)
app.include_router(stores.router)
app.include_router(reviews.router)
