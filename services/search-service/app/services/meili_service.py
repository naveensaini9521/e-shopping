# services/search-service/app/services/meili_service.py
import meilisearch
import logging
from ..core import config

logger = logging.getLogger(__name__)

def get_client():
    return meilisearch.Client(config.MEILI_URL, config.MEILI_KEY)

def get_index():
    return get_client().index("products")

def setup_meilisearch():
    client = get_client()
    try:
        client.create_index("products", {"primaryKey": "id"})
    except Exception:
        pass
    
    index = get_index()
    index.update_searchable_attributes(["name", "description"])
    index.update_filterable_attributes(["category_id", "price"])
    index.update_sortable_attributes(["price"])
    logger.info("Meilisearch index 'products' configured.")

def add_or_update_product(product: dict):
    try:
        get_index().add_documents([product])
        logger.info(f"Indexed product: {product.get('id')}")
    except Exception as e:
        logger.error(f"Failed to index product: {e}")

def delete_product(product_id: int):
    try:
        get_index().delete_document(product_id)
        logger.info(f"Deleted product from index: {product_id}")
    except Exception as e:
        logger.error(f"Failed to delete product from index: {e}")