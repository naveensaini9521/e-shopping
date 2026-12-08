import os
import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException
from minio import Minio
from minio.error import S3Error

router = APIRouter(prefix="/api/media", tags=["Media"])

# Use environment variables for security
minio_client = Minio(
    os.getenv("MINIO_ENDPOINT", "minio:9000"),
    access_key=os.getenv("MINIO_ACCESS_KEY", "admin"),
    secret_key=os.getenv("MINIO_SECRET_KEY", "admin123"),
    secure=False
)

BUCKET_NAME = "product-images"

@router.post("/upload")
async def upload_image(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    file_ext = file.filename.split(".")[-1] if file.filename else "jpg"
    object_name = f"{uuid.uuid4()}.{file_ext}"

    try:
        # Upload to MinIO
        minio_client.put_object(
            BUCKET_NAME,
            object_name,
            file.file,
            length=-1, 
            part_size=10*1024*1024,
            content_type=file.content_type
        )
        
        # Return the public URL routed through Istio
        return {"url": f"http://shopping-mart.local/images/{BUCKET_NAME}/{object_name}"}

    except S3Error as e:
        raise HTTPException(status_code=500, detail=f"MinIO Error: {str(e)}")