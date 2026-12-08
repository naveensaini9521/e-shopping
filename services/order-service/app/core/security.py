from fastapi import Header, HTTPException
from jose import jwt, JWTError
import os

def get_current_user_id(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")
    
    token = authorization.replace("Bearer ", "")
    try:
        payload = jwt.decode(
            token, key="secret", algorithms=["RS256"],
            options={"verify_signature": False, "verify_aud": False, "verify_exp": False}
        )
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Token missing user ID")
        return user_id
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")