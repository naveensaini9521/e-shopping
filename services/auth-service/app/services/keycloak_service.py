from keycloak import KeycloakAdmin
from keycloak.exceptions import KeycloakPostError
from fastapi import HTTPException
from ..core import config

def get_admin_client() -> KeycloakAdmin:
    return KeycloakAdmin(
        server_url=config.KEYCLOAK_INTERNAL_URL,
        username=config.KEYCLOAK_ADMIN_USER,
        password=config.KEYCLOAK_ADMIN_PASS,
        realm_name=config.KEYCLOAK_REALM,
        user_realm_name="master",
        verify=True
    )

def register_user_in_keycloak(email: str, password: str, first_name: str, last_name: str, role: str):
    try:
        admin = get_admin_client()
        
        # 1. Create User
        user_id = admin.create_user({
            "email": email,
            "username": email,
            "enabled": True,
            "firstName": first_name,
            "lastName": last_name,
            "emailVerified": True,
            "credentials": [{"value": password, "type": "password", "temporary": False}]
        })

        # 2. Assign Role
        role_name = role if role in ["user", "retailer"] else "user"
        keycloak_role = admin.get_realm_role(role_name)
        if keycloak_role:
            admin.assign_realm_roles(user_id, [keycloak_role])

        return user_id, role_name

    except KeycloakPostError as e:
        if e.response_code == 409:
            raise HTTPException(status_code=400, detail="User with this email already exists")
        raise HTTPException(status_code=400, detail=str(e))