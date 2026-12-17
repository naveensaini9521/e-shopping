import logging
import threading
from fastapi import FastAPI
from contextlib import asynccontextmanager
from .database import init_db
from .core.database import engine
from .routers import tracking
from .kafka_listener import start_kafka_listener
from . import models  

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    thread = threading.Thread(target=start_kafka_listener, daemon=True)
    thread.start()
    yield
    await engine.dispose()

app = FastAPI(title="Tracking Service", lifespan=lifespan)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "tracking-service"}

app.include_router(tracking.router)