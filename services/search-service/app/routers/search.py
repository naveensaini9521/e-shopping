# services/search-service/app/routers/search.py
import os
import meilisearch
from fastapi import APIRouter, Query, HTTPException
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/search", tags=["Search"])

MEILI_URL = os.getenv("MEILI_URL", "http://meilisearch:7700")
MEILI_KEY = os.getenv("MEILI_MASTER_KEY", "")
client = meilisearch.Client(MEILI_URL, MEILI_KEY)
index = client.index("products")

@router.get("/")
def search_products(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=100),
):
    """
    Search products using Meilisearch.
    Supports typo tolerance and partial matching.
    """
    try:
        result = index.search(q, {"limit": limit})
        return {
            "query": q,
            "hits": result["hits"],
            "estimatedTotalHits": result.get("estimatedTotalHits", len(result["hits"]))
        }
    except Exception as e:
        logger.error(f"Search error: {e}")
        raise HTTPException(status_code=500, detail="Search service failed")