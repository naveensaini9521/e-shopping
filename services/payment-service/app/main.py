from fastapi import FastAPI
from contextlib import asynccontextmanager
from .core.database import engine, Base
from .routers import payments
from . import models

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()

app = FastAPI(title="Payment Service", lifespan=lifespan)
app.include_router(payments.router)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "payment-service"}