import os
from fastapi import FastAPI, HTTPException, Depends, status
from pydantic import BaseModel, EmailStr
from keycloak import KeycloakAdmin
from keycloak.exceptions import KeycloakPostError

app = FastAPI(title="Auth Service")

# Keycloak Admin Setup
KEYCLOAK_SERVER_URL = os.getenv("KEYCLOAK_INTERNAL_URL", "http://keycloak-service.shopping-mart.svc.cluster.local:8080")
KEYCLOAK_REALM = os.getenv("KEYCLOAK_REALM", "shopping-mart")
KEYCLOAK_ADMIN_USER = os.getenv("KEYCLOAK_ADMIN_USER", "admin")
KEYCLOAK_ADMIN_PASS = os.getenv("KEYCLOAK_ADMIN_PASS", "admin-password-here")

def get_keycloak_admin():
    return KeycloakAdmin(
        server_url=KEYCLOAK_SERVER_URL,
        username=KEYCLOAK_ADMIN_USER,
        password=KEYCLOAK_ADMIN_PASS,
        realm_name=KEYCLOAK_REALM,
        user_realm_name="master",
        verify=True
    )

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    first_name: str
    last_name: str
    role: str = "user" # "user" or "retailer"

@app.get("/health")
def health():
    return {"status": "healthy", "service": "auth-service"}

@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(request: RegisterRequest):
    try:
        admin = get_keycloak_admin()
        
        # 1. Create User
        user_id = admin.create_user({
            "email": request.email,
            "username": request.email,
            "enabled": True,
            "firstName": request.first_name,
            "lastName": request.last_name,
            "credentials": [{"value": request.password, "type": "password", "temporary": False}]
        })

        # 2. Assign Role (user or retailer)
        role_name = request.role if request.role in ["user", "retailer"] else "user"
        
        # Find the role ID
        role = admin.get_realm_role(role_name)
        if role:
            admin.assign_realm_roles(user_id, [role])

        return {"message": "User registered successfully", "user_id": user_id, "role": role_name}

    except KeycloakPostError as e:
        if e.response_code == 409:
            raise HTTPException(status_code=400, detail="User with this email already exists")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")