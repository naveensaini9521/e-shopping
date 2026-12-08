#!/usr/bin/env bash
# scripts/setup-keycloak.sh
set -euo pipefail

NAMESPACE="shopping-mart"
KEYCLOAK_URL="http://keycloak-service.shopping-mart.svc.cluster.local:8080"
REALM="shopping-mart"

echo "Waiting for Keycloak to be ready..."
kubectl -n $NAMESPACE wait --for=condition=available deployment/keycloak --timeout=300s

# 1. Login as Admin
ADMIN_PASS=$(kubectl -n $NAMESPACE get secret keycloak-initial-admin -o jsonpath='{.data.password}' | base64 -d)
ADMIN_TOKEN=$(curl -s -X POST "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=temp-admin" \
  -d "password=$ADMIN_PASS" \
  -d "grant_type=password" \
  -d "client_id=admin-cli" | jq -r '.access_token')

# 2. Create Realm
echo "Creating Realm..."
curl -s -X POST "$KEYCLOAK_URL/admin/realms" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"realm\": \"$REALM\", \"enabled\": true}"

# 3. Create Roles
echo "Creating Roles..."
for role in admin retailer user; do
  curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM/roles" \
    -H "Authorization: Bearer $ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"name\": \"$role\"}"
done

# 4. Create Clients
echo "Creating Clients..."
# 4a. shopping-ui
curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM/clients" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"clientId":"shopping-ui","enabled":true,"publicClient":false,"serviceAccountsEnabled":false,"directAccessGrantsEnabled":true,"redirectUris":["http://shopping-mart.local/*"],"webOrigins":["http://shopping-mart.local"]}'
UI_SECRET=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM/clients?clientId=shopping-ui" -H "Authorization: Bearer $ADMIN_TOKEN" | jq -r '.[0].secret')

# 4b. shopping-admin
curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM/clients" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"clientId":"shopping-admin","enabled":true,"publicClient":false,"serviceAccountsEnabled":true}'
ADMIN_SECRET=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM/clients?clientId=shopping-admin" -H "Authorization: Bearer $ADMIN_TOKEN" | jq -r '.[0].secret')

# 4c. order-service-client
curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM/clients" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"clientId":"order-service-client","enabled":true,"publicClient":false,"serviceAccountsEnabled":true}'
ORDER_SECRET=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM/clients?clientId=order-service-client" -H "Authorization: Bearer $ADMIN_TOKEN" | jq -r '.[0].secret')

# 5. Update K8s Secrets
echo "Updating Kubernetes Secrets..."
kubectl -n $NAMESPACE patch secret shopping-mart-secret --type=merge -p "{\"data\":{\"KEYCLOAK_CLIENT_SECRET\":\"$(echo -n $UI_SECRET | base64)\",\"KEYCLOAK_ADMIN_CLIENT_SECRET\":\"$(echo -n $ADMIN_SECRET | base64)\",\"ORDER_SERVICE_CLIENT_SECRET\":\"$(echo -n $ORDER_SECRET | base64)\"}}"

echo "Keycloak Setup Complete!"