# shared/redis/redis_client.py
import os
import logging
from redis.asyncio import Redis, ConnectionPool

logger = logging.getLogger(__name__)

REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))

pool = ConnectionPool(
    host=REDIS_HOST,
    port=REDIS_PORT,
    db=0,
    decode_responses=True,
    max_connections=50,
)

client = Redis(connection_pool=pool)

async def get_redis():
    yield client

async def set_cache(key: str, value: str, expire_seconds: int = 3600):
    try:
        await client.setex(key, expire_seconds, value)
    except Exception:
        logger.exception("Redis set_cache failed")

async def get_cache(key: str):
    try:
        return await client.get(key)
    except Exception:
        logger.exception("Redis get_cache failed")
        return None

async def close_redis():
    await client.aclose()
    await pool.aclose()