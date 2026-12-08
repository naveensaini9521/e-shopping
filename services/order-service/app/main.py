from fastapi import FastAPI
from contextlib import asynccontextmanager
from .core.database import engine, Base
from .routers import orders
from . import models 
from shared.kafka.kafka_client import close_kafka_producer
from shared.redis.redis_client import close_redis
@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    close_producer
    await engine.dispose()

app = FastAPI(title="Order Service", lifespan=lifespan)
app.include_router(orders.router)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "order-service"}