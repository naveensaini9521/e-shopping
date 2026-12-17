# services/tracking-service/app/database.py
from .core.database import Base, engine

async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("Tracking service tables initialized")