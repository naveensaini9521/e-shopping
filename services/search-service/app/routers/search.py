# services/search-service/app/routers/search.py
from fastapi import APIRouter, Query, HTTPException
import logging
from ..services.meili_service import get_index

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/search", tags=["Search"])

@router.get("/")
def search_products(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=100),
):
    try:
        result = get_index().search(q, {"limit": limit})
        return {
            "query": q,
            "hits": result["hits"],
            "estimatedTotalHits": result.get("estimatedTotalHits", len(result["hits"]))
        }
    except Exception as e:
        logger.error(f"Search error: {e}")
        raise HTTPException(status_code=500, detail="Search service failed")
    
@router.get("/autocomplete")
def autocomplete(q: str = Query(..., min_length=1)):
    result = get_index().search(q, {"limit": 5, "attributesToRetrieve": ["name", "id"]})
    return [hit["name"] for hit in result["hits"]]