# services/cart-service/app/core/security.py
from fastapi import Header, HTTPException
from jose import jwt, JWTError
import os

KEYCLOAK_JWKS_URL = os.getenv(
    "KEYCLOAK_JWKS_URL",
    "http://keycloak-service.shopping-mart.svc.cluster.local:8080/realms/shopping-mart/protocol/openid-connect/certs"
)

def get_current_user_id(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required. Missing Bearer token.")
    
    token = authorization.replace("Bearer ", "")
    
    try:
        payload = jwt.decode(
            token,
            key="secret", 
            algorithms=["RS256"],
            options={
                "verify_signature": False, 
                "verify_aud": False,
                "verify_exp": False  
            }
        )
        
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Token does not contain a user ID")
            
        return user_id
        
    except JWTError as e:
        print(f"JWT Decode Error: {str(e)}")
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")
    except Exception as e:
        print(f"Unexpected Error: {str(e)}")
        raise HTTPException(status_code=401, detail="Could not validate token")