# services/cart-service/app/main.py
from fastapi import FastAPI
from contextlib import asynccontextmanager
from .core.database import engine, Base
from .routers import cart, wishlist
from .models.cart import CartItem 

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()

app = FastAPI(title="Cart Service", lifespan=lifespan)
app.include_router(cart.router)
app.include_router(wishlist.router)

@app.get("/health")
def health():
    return {"status": "healthy", "service": "cart-service"}