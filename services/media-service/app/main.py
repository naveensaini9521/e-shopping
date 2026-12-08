from fastapi import FastAPI
from .routers import media

app = FastAPI(title="Media Service")

@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "media-service"}

app.include_router(media.router)