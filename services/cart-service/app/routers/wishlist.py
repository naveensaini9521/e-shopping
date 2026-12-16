from fastapi import APIRouter, Depends
from shared.redis.redis_client import get_redis
from ..core.security import get_current_user_id

router = APIRouter(prefix="/api/wishlist", tags=["Wishlist"])

@router.post("/{product_id}")
async def add_to_wishlist(product_id: int, user_id: str = Depends(get_current_user_id), redis=Depends(get_redis)):
    await redis.sadd(f"wishlist:{user_id}", product_id)
    return {"message": "Added to wishlist"}

@router.delete("/{product_id}")
async def remove_from_wishlist(product_id: int, user_id: str = Depends(get_current_user_id), redis=Depends(get_redis)):
    await redis.srem(f"wishlist:{user_id}", product_id)
    return {"message": "Removed from wishlist"}

@router.get("/")
async def get_wishlist(user_id: str = Depends(get_current_user_id), redis=Depends(get_redis)):
    items = await redis.smembers(f"wishlist:{user_id}")
    return {"items": [int(i) for i in items]}