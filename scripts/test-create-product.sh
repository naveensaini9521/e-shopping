#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://shopping-mart.local}"
PRODUCT_FILE="${1:-product-test.json}"

if [[ ! -f "$PRODUCT_FILE" ]]; then
    echo "Product JSON not found: $PRODUCT_FILE"
    exit 1
fi

python3 -m json.tool "$PRODUCT_FILE" >/dev/null

read -rsp "Keycloak access token: " ACCESS_TOKEN
echo

if [[ -z "$ACCESS_TOKEN" ]]; then
    echo "Access token is required."
    exit 1
fi

RESPONSE_FILE=$(mktemp)
trap 'rm -f "$RESPONSE_FILE"; unset ACCESS_TOKEN' EXIT

STATUS=$(curl -sS \
    -o "$RESPONSE_FILE" \
    -w "%{http_code}" \
    -X POST \
    "$BASE_URL/api/services?service=product&path=%2Fapi%2Fproducts%2F" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    --data-binary "@$PRODUCT_FILE")

echo
echo "HTTP Status: $STATUS"
echo "Response:"
python3 -m json.tool "$RESPONSE_FILE" 2>/dev/null || cat "$RESPONSE_FILE"
echo

if [[ "$STATUS" == "200" || "$STATUS" == "201" ]]; then
    echo "Product creation successful."
else
    echo "Product creation failed."
    exit 1
fi
