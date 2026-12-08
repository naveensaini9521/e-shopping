from fastapi import APIRouter, status
from ..schemas.auth import RegisterRequest
from ..services import keycloak_service

router = APIRouter(prefix="/api/auth", tags=["Auth"])

@router.get("/health")
def health():
    return {"status": "healthy", "service": "auth-service"}

@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(request: RegisterRequest):
    user_id, role = keycloak_service.register_user_in_keycloak(
        email=request.email,
        password=request.password,
        first_name=request.first_name,
        last_name=request.last_name,
        role=request.role
    )
    return {"message": "User registered successfully", "user_id": user_id, "role": role}