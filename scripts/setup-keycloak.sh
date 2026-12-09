
#!/usr/bin/env bash
# scripts/setup-keycloak.sh

set -euo pipefail

# ==============================================================================
# Configuration
# ==============================================================================

NAMESPACE="${NAMESPACE:-shopping-mart}"
KEYCLOAK_URL="${KEYCLOAK_URL:-http://shopping-mart.local}"
REALM="${REALM:-shopping-mart}"

ADMIN_SECRET_NAME="${ADMIN_SECRET_NAME:-keycloak-initial-admin}"
APP_SECRET_NAME="${APP_SECRET_NAME:-shopping-mart-secret}"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

log() {
    echo
    echo "=================================================="
    echo "$1"
    echo "=================================================="
}

die() {
    echo "ERROR: $1" >&2
    exit 1
}

# ==============================================================================
# Prerequisites
# ==============================================================================

for cmd in kubectl curl jq base64; do
    command -v "$cmd" >/dev/null 2>&1 ||
        die "$cmd is not installed."
done

kubectl get namespace "$NAMESPACE" >/dev/null 2>&1 ||
    die "Namespace '$NAMESPACE' does not exist."

kubectl -n "$NAMESPACE" get secret "$ADMIN_SECRET_NAME" >/dev/null 2>&1 ||
    die "Secret '$ADMIN_SECRET_NAME' does not exist."

kubectl -n "$NAMESPACE" get secret "$APP_SECRET_NAME" >/dev/null 2>&1 ||
    die "Secret '$APP_SECRET_NAME' does not exist."

# ==============================================================================
# Wait for Keycloak
# ==============================================================================

log "[1/6] Waiting for Keycloak"

# Support either Deployment or StatefulSet installations.
if kubectl -n "$NAMESPACE" get deployment keycloak >/dev/null 2>&1; then
    kubectl -n "$NAMESPACE" rollout status deployment/keycloak \
        --timeout=300s

elif kubectl -n "$NAMESPACE" get statefulset keycloak >/dev/null 2>&1; then
    kubectl -n "$NAMESPACE" rollout status statefulset/keycloak \
        --timeout=300s

else
    echo "No Deployment/StatefulSet named keycloak found."
    echo "Waiting for Keycloak service endpoint instead."
fi

# Check internal Kubernetes DNS and HTTP connectivity.
READY=0

for attempt in $(seq 1 60); do
    if curl -fsS --connect-timeout 3 \
        "$KEYCLOAK_URL/realms/master" >/dev/null 2>&1; then
        READY=1
        break
    fi

    sleep 5
done

[[ "$READY" -eq 1 ]] ||
    die "Keycloak is not reachable at $KEYCLOAK_URL"

echo "Keycloak is reachable."

# ==============================================================================
# Read administrator credentials
# ==============================================================================

log "[2/6] Reading administrator credentials"

ADMIN_PASS_ENCODED="$(
    kubectl -n "$NAMESPACE" get secret "$ADMIN_SECRET_NAME" \
        -o jsonpath='{.data.password}'
)"

[[ -n "$ADMIN_PASS_ENCODED" ]] ||
    die "Admin password not found in $ADMIN_SECRET_NAME."

ADMIN_PASS="$(printf '%s' "$ADMIN_PASS_ENCODED" | base64 --decode)"

ADMIN_USER_ENCODED="$(
    kubectl -n "$NAMESPACE" get secret "$ADMIN_SECRET_NAME" \
        -o jsonpath='{.data.username}'
)"

if [[ -n "$ADMIN_USER_ENCODED" ]]; then
    ADMIN_USER="$(printf '%s' "$ADMIN_USER_ENCODED" | base64 --decode)"
else
    ADMIN_USER="temp-admin"
fi

# ==============================================================================
# Authentication
# ==============================================================================

log "[3/6] Authenticating with Keycloak"

TOKEN_RESPONSE="$(
    curl -fsS -X POST \
        "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
        -H "Content-Type: application/x-www-form-urlencoded" \
        --data-urlencode "username=$ADMIN_USER" \
        --data-urlencode "password=$ADMIN_PASS" \
        --data-urlencode "grant_type=password" \
        --data-urlencode "client_id=admin-cli"
)" || die "Keycloak authentication failed."

ADMIN_TOKEN="$(printf '%s' "$TOKEN_RESPONSE" | jq -er '.access_token')" ||
    die "Could not extract administrator access token."

echo "Authentication successful."

# ==============================================================================
# HTTP helper
# ==============================================================================

HTTP_CODE=""
HTTP_BODY=""

request() {
    local method="$1"
    local url="$2"
    local data="${3:-}"

    local args=(
        -sS
        -X "$method"
        "$url"
        -H "Authorization: Bearer $ADMIN_TOKEN"
        -H "Content-Type: application/json"
        -o "$TMP_DIR/response.json"
        -w "%{http_code}"
    )

    if [[ -n "$data" ]]; then
        args+=(--data "$data")
    fi

    HTTP_CODE="$(curl "${args[@]}")"
    HTTP_BODY="$(cat "$TMP_DIR/response.json")"
}

require_success() {
    [[ "$HTTP_CODE" =~ ^2[0-9][0-9]$ ]] ||
        die "Keycloak API error: HTTP $HTTP_CODE - $HTTP_BODY"
}

# ==============================================================================
# Create or reuse realm
# ==============================================================================

log "[4/6] Configuring realm and roles"

request GET "$KEYCLOAK_URL/admin/realms/$REALM"

if [[ "$HTTP_CODE" == "404" ]]; then
    echo "Creating realm: $REALM"

    REALM_JSON="$(
        jq -n --arg realm "$REALM" \
            '{realm:$realm, enabled:true}'
    )"

    request POST "$KEYCLOAK_URL/admin/realms" "$REALM_JSON"
    require_success

elif [[ "$HTTP_CODE" =~ ^2 ]]; then
    echo "Realm '$REALM' already exists."

else
    die "Could not check realm: HTTP $HTTP_CODE - $HTTP_BODY"
fi

# Create missing roles.
for role in admin retailer user; do
    request GET "$KEYCLOAK_URL/admin/realms/$REALM/roles/$role"

    if [[ "$HTTP_CODE" == "404" ]]; then
        echo "Creating role: $role"

        ROLE_JSON="$(
            jq -n --arg name "$role" '{name:$name}'
        )"

        request POST "$KEYCLOAK_URL/admin/realms/$REALM/roles" "$ROLE_JSON"
        require_success

    elif [[ "$HTTP_CODE" =~ ^2 ]]; then
        echo "Role '$role' already exists."

    else
        die "Could not check role '$role': HTTP $HTTP_CODE"
    fi
done

# ==============================================================================
# Create or update clients
# ==============================================================================

log "[5/6] Configuring clients"


configure_client() {
    local client_id="$1"
    local client_json="$2"
    local client_list
    local internal_id
    local existing_json
    local existing_config
    local desired_config

    request GET \
        "$KEYCLOAK_URL/admin/realms/$REALM/clients?clientId=$client_id"

    require_success

    client_list="$HTTP_BODY"

    internal_id="$(
        printf '%s' "$client_list" |
            jq -r '.[0].id // empty'
    )"

    if [[ -z "$internal_id" ]]; then
        echo "Client '$client_id' does not exist. Creating it..."

        request POST \
            "$KEYCLOAK_URL/admin/realms/$REALM/clients" \
            "$client_json"

        require_success

        request GET \
            "$KEYCLOAK_URL/admin/realms/$REALM/clients?clientId=$client_id"

        require_success

        internal_id="$(
            printf '%s' "$HTTP_BODY" |
                jq -er '.[0].id'
        )" || die "Could not find client ID for $client_id."

    else
        echo "Client '$client_id' already exists."

        request GET \
            "$KEYCLOAK_URL/admin/realms/$REALM/clients/$internal_id"

        require_success

        existing_json="$HTTP_BODY"

        existing_config="$(
            printf '%s' "$existing_json" |
                jq -S '{
                    clientId: (.clientId // ""),
                    enabled: (.enabled // false),
                    protocol: (.protocol // ""),
                    publicClient: (.publicClient // false),
                    clientAuthenticatorType: (.clientAuthenticatorType // ""),
                    serviceAccountsEnabled: (.serviceAccountsEnabled // false),
                    standardFlowEnabled: (.standardFlowEnabled // false),
                    directAccessGrantsEnabled: (.directAccessGrantsEnabled // false),
                    redirectUris: ((.redirectUris // []) | sort),
                    webOrigins: ((.webOrigins // []) | sort)
                }'
        )"

        desired_config="$(
            printf '%s' "$client_json" |
                jq -S '{
                    clientId: (.clientId // ""),
                    enabled: (.enabled // false),
                    protocol: (.protocol // ""),
                    publicClient: (.publicClient // false),
                    clientAuthenticatorType: (.clientAuthenticatorType // ""),
                    serviceAccountsEnabled: (.serviceAccountsEnabled // false),
                    standardFlowEnabled: (.standardFlowEnabled // false),
                    directAccessGrantsEnabled: (.directAccessGrantsEnabled // false),
                    redirectUris: ((.redirectUris // []) | sort),
                    webOrigins: ((.webOrigins // []) | sort)
                }'
        )"

        if [[ "$existing_config" == "$desired_config" ]]; then
            echo "Client '$client_id' is already correctly configured. Skipping update."
        else
            echo "Client '$client_id' configuration differs. Updating..."

            request PUT \
                "$KEYCLOAK_URL/admin/realms/$REALM/clients/$internal_id" \
                "$client_json"

            require_success

            echo "Client '$client_id' updated."
        fi
    fi

    # Retrieve the existing client secret.
    request GET \
        "$KEYCLOAK_URL/admin/realms/$REALM/clients/$internal_id/client-secret"

    require_success

    printf '%s' "$HTTP_BODY" | jq -er '.value'
}


# shopping-ui: confidential NextAuth client.
UI_CLIENT_JSON="$(
    jq -n '{
        clientId: "shopping-ui",
        enabled: true,
        protocol: "openid-connect",
        publicClient: false,
        clientAuthenticatorType: "client-secret",
        serviceAccountsEnabled: false,
        standardFlowEnabled: true,
        directAccessGrantsEnabled: false,
        redirectUris: ["http://shopping-mart.local/*"],
        webOrigins: ["http://shopping-mart.local"]
    }'
)"

# shopping-admin: confidential service-account client.
ADMIN_CLIENT_JSON="$(
    jq -n '{
        clientId: "shopping-admin",
        enabled: true,
        protocol: "openid-connect",
        publicClient: false,
        clientAuthenticatorType: "client-secret",
        serviceAccountsEnabled: true,
        standardFlowEnabled: false,
        directAccessGrantsEnabled: false
    }'
)"

# order-service-client: confidential service-account client.
ORDER_CLIENT_JSON="$(
    jq -n '{
        clientId: "order-service-client",
        enabled: true,
        protocol: "openid-connect",
        publicClient: false,
        clientAuthenticatorType: "client-secret",
        serviceAccountsEnabled: true,
        standardFlowEnabled: false,
        directAccessGrantsEnabled: false
    }'
)"

UI_SECRET="$(configure_client shopping-ui "$UI_CLIENT_JSON")"
ADMIN_SECRET="$(configure_client shopping-admin "$ADMIN_CLIENT_JSON")"
ORDER_SECRET="$(configure_client order-service-client "$ORDER_CLIENT_JSON")"


# ==============================================================================
# Configure client protocol mapper and service-account role assignments
# ==============================================================================

log "Configuring Keycloak protocol mapper and service-account roles"

# Get the internal Keycloak client ID from its public clientId.
get_client_internal_id() {
    local client_id="$1"

    request GET \
        "$KEYCLOAK_URL/admin/realms/$REALM/clients?clientId=$client_id"

    require_success

    printf '%s' "$HTTP_BODY" |
        jq -er '.[0].id // empty' ||
        die "Could not find internal ID for client: $client_id"
}

# ----------------------------------------------------------------------
# A. Configure shopping-ui realm role mapper
# ----------------------------------------------------------------------

configure_realm_role_mapper() {
    local client_internal_id="$1"
    local mapper_name="realm-roles"
    local mapper_json
    local mapper_list
    local mapper_id
    local existing_config
    local desired_config

    mapper_json="$(
        jq -n --arg name "$mapper_name" '{
            name: $name,
            protocol: "openid-connect",
            protocolMapper: "oidc-usermodel-realm-role-mapper",
            consentRequired: false,
            config: {
                "multivalued": "true",
                "userinfo.token.claim": "true",
                "id.token.claim": "true",
                "access.token.claim": "true",
                "claim.name": "realm_access.roles",
                "jsonType.label": "String"
            }
        }'
    )"

    request GET \
        "$KEYCLOAK_URL/admin/realms/$REALM/clients/$client_internal_id/protocol-mappers/models"

    require_success

    mapper_list="$HTTP_BODY"

    mapper_id="$(
        printf '%s' "$mapper_list" |
            jq -r --arg name "$mapper_name" \
                '.[] | select(.name == $name) | .id' |
            head -n 1
    )"

    if [[ -z "$mapper_id" ]]; then
        echo "Creating realm role mapper for shopping-ui..."

        request POST \
            "$KEYCLOAK_URL/admin/realms/$REALM/clients/$client_internal_id/protocol-mappers/models" \
            "$mapper_json"

        require_success

        echo "Realm role mapper created."
        return
    fi

    existing_config="$(
        printf '%s' "$mapper_list" |
            jq -S --arg name "$mapper_name" '
                .[] |
                select(.name == $name) |
                {
                    name,
                    protocol,
                    protocolMapper,
                    consentRequired,
                    config: {
                        "multivalued": .config.multivalued,
                        "userinfo.token.claim": .config["userinfo.token.claim"],
                        "id.token.claim": .config["id.token.claim"],
                        "access.token.claim": .config["access.token.claim"],
                        "claim.name": .config["claim.name"],
                        "jsonType.label": .config["jsonType.label"]
                    }
                }
            '
    )"

    desired_config="$(
        printf '%s' "$mapper_json" |
            jq -S '{
                name,
                protocol,
                protocolMapper,
                consentRequired,
                config: {
                    "multivalued": .config.multivalued,
                    "userinfo.token.claim": .config["userinfo.token.claim"],
                    "id.token.claim": .config["id.token.claim"],
                    "access.token.claim": .config["access.token.claim"],
                    "claim.name": .config["claim.name"],
                    "jsonType.label": .config["jsonType.label"]
                }
            }'
    )"

    if [[ "$existing_config" == "$desired_config" ]]; then
        echo "Realm role mapper is already correctly configured. Skipping."
    else
        echo "Updating existing realm role mapper..."

        request PUT \
            "$KEYCLOAK_URL/admin/realms/$REALM/clients/$client_internal_id/protocol-mappers/models/$mapper_id" \
            "$mapper_json"

        require_success

        echo "Realm role mapper updated."
    fi
}

# ----------------------------------------------------------------------
# B. Assign realm-management client roles to shopping-admin
# ----------------------------------------------------------------------

assign_client_roles() {
    local client_internal_id="$1"
    local service_account_id="$2"
    shift 2

    local role_name
    local role_json
    local role_id
    local current_roles
    local missing_roles="[]"
    local missing_count

    for role_name in "$@"; do
        # Get the requested role from the realm-management client.
        request GET \
            "$KEYCLOAK_URL/admin/realms/$REALM/clients/$client_internal_id/roles/$role_name"

        require_success

        role_json="$HTTP_BODY"
        role_id="$(printf '%s' "$role_json" | jq -er '.id')"

        # Check existing service-account role assignments.
        request GET \
            "$KEYCLOAK_URL/admin/realms/$REALM/users/$service_account_id/role-mappings/clients/$client_internal_id"

        require_success

        current_roles="$HTTP_BODY"

        if printf '%s' "$current_roles" |
            jq -e --arg id "$role_id" 'any(.[]; .id == $id)' >/dev/null; then

            echo "Service-account role '$role_name' already assigned. Skipping."

        else
            echo "Assigning missing service-account role: $role_name"

            missing_roles="$(
                jq -cn \
                    --argjson existing "$missing_roles" \
                    --argjson role "$role_json" \
                    '$existing + [$role]'
            )"
        fi
    done

    missing_count="$(printf '%s' "$missing_roles" | jq 'length')"

    if [[ "$missing_count" -gt 0 ]]; then
        request POST \
            "$KEYCLOAK_URL/admin/realms/$REALM/users/$service_account_id/role-mappings/clients/$client_internal_id" \
            "$missing_roles"

        require_success

        echo "Assigned $missing_count missing client role(s)."
    fi
}

# ----------------------------------------------------------------------
# C. Assign realm role to order-service-client
# ----------------------------------------------------------------------

assign_realm_roles() {
    local service_account_id="$1"
    shift

    local role_name
    local role_json
    local role_id
    local current_roles
    local missing_roles="[]"
    local missing_count

    for role_name in "$@"; do
        request GET \
            "$KEYCLOAK_URL/admin/realms/$REALM/roles/$role_name"

        require_success

        role_json="$HTTP_BODY"
        role_id="$(printf '%s' "$role_json" | jq -er '.id')"

        request GET \
            "$KEYCLOAK_URL/admin/realms/$REALM/users/$service_account_id/role-mappings/realm"

        require_success

        current_roles="$HTTP_BODY"

        if printf '%s' "$current_roles" |
            jq -e --arg id "$role_id" 'any(.[]; .id == $id)' >/dev/null; then

            echo "Realm role '$role_name' already assigned. Skipping."

        else
            echo "Assigning missing realm role: $role_name"

            missing_roles="$(
                jq -cn \
                    --argjson existing "$missing_roles" \
                    --argjson role "$role_json" \
                    '$existing + [$role]'
            )"
        fi
    done

    missing_count="$(printf '%s' "$missing_roles" | jq 'length')"

    if [[ "$missing_count" -gt 0 ]]; then
        request POST \
            "$KEYCLOAK_URL/admin/realms/$REALM/users/$service_account_id/role-mappings/realm" \
            "$missing_roles"

        require_success

        echo "Assigned $missing_count missing realm role(s)."
    fi
}

# ----------------------------------------------------------------------
# D. Resolve client IDs and service-account user IDs
# ----------------------------------------------------------------------

UI_CLIENT_INTERNAL_ID="$(get_client_internal_id shopping-ui)"
ADMIN_CLIENT_INTERNAL_ID="$(get_client_internal_id shopping-admin)"
ORDER_CLIENT_INTERNAL_ID="$(get_client_internal_id order-service-client)"

REALM_MANAGEMENT_INTERNAL_ID="$(get_client_internal_id realm-management)"

request GET \
    "$KEYCLOAK_URL/admin/realms/$REALM/clients/$ADMIN_CLIENT_INTERNAL_ID/service-account-user"

require_success

ADMIN_SERVICE_ACCOUNT_ID="$(printf '%s' "$HTTP_BODY" | jq -er '.id')" ||
    die "Could not find shopping-admin service account."

request GET \
    "$KEYCLOAK_URL/admin/realms/$REALM/clients/$ORDER_CLIENT_INTERNAL_ID/service-account-user"

require_success

ORDER_SERVICE_ACCOUNT_ID="$(printf '%s' "$HTTP_BODY" | jq -er '.id')" ||
    die "Could not find order-service-client service account."

# ----------------------------------------------------------------------
# E. Apply desired configurations
# ----------------------------------------------------------------------

echo
echo "Configuring shopping-ui role mapper..."

configure_realm_role_mapper "$UI_CLIENT_INTERNAL_ID"

echo
echo "Configuring shopping-admin service-account roles..."

assign_client_roles \
    "$REALM_MANAGEMENT_INTERNAL_ID" \
    "$ADMIN_SERVICE_ACCOUNT_ID" \
    manage-users \
    view-users \
    view-realm

echo
echo "Configuring order-service-client service-account roles..."

assign_realm_roles \
    "$ORDER_SERVICE_ACCOUNT_ID" \
    user

echo
echo "Keycloak mapper and service-account role configuration verified."

[[ -n "$UI_SECRET" && -n "$ADMIN_SECRET" && -n "$ORDER_SECRET" ]] ||
    die "One or more client secrets are empty."

# ==============================================================================
# Update Kubernetes Secret
# ==============================================================================

log "[6/6] Updating Kubernetes Secret"

encode_base64() {
    printf '%s' "$1" | base64 | tr -d '\n'
}

PATCH_JSON="$(
    jq -n \
        --arg ui "$(encode_base64 "$UI_SECRET")" \
        --arg admin "$(encode_base64 "$ADMIN_SECRET")" \
        --arg order "$(encode_base64 "$ORDER_SECRET")" \
        '{
            data: {
                KEYCLOAK_CLIENT_SECRET: $ui,
                KEYCLOAK_ADMIN_CLIENT_SECRET: $admin,
                ORDER_SERVICE_CLIENT_SECRET: $order
            }
        }'
)"

kubectl -n "$NAMESPACE" patch secret "$APP_SECRET_NAME" \
    --type=merge \
    -p "$PATCH_JSON"

echo
echo "=================================================="
echo " KEYCLOAK SETUP COMPLETED"
echo "=================================================="
echo "Realm: $REALM"
echo "Roles: admin, retailer, user"
echo "Clients: shopping-ui, shopping-admin, order-service-client"
echo "Secret updated: $APP_SECRET_NAME"
