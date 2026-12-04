#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://shopping-mart.local"
PRODUCT_ID="${PRODUCT_ID:-1}"

read -rsp "Customer access token: " CUSTOMER_TOKEN
echo
read -rsp "Retailer access token: " RETAILER_TOKEN
echo
read -rsp "Admin access token: " ADMIN_TOKEN
echo

test_api() {
    local label="$1"
    local token="$2"
    local method="$3"
    local path="$4"

    local code
    code=$(curl -sS -o /dev/null -w '%{http_code}' \
        -X "$method" \
        -H "Authorization: Bearer $token" \
        "$BASE_URL$path")

    printf '%-35s HTTP %s\n' "$label" "$code"
}

echo
echo "=== Product RBAC tests ==="

test_api "Customer: read products" \
    "$CUSTOMER_TOKEN" GET "/api/products/"

test_api "Customer: create product" \
    "$CUSTOMER_TOKEN" POST "/api/products/"

test_api "Retailer: read own products" \
    "$RETAILER_TOKEN" GET "/api/products/mine"

test_api "Retailer: update product" \
    "$RETAILER_TOKEN" PUT "/api/products/$PRODUCT_ID"

test_api "Admin: read products" \
    "$ADMIN_TOKEN" GET "/api/products/"

unset CUSTOMER_TOKEN RETAILER_TOKEN ADMIN_TOKEN
