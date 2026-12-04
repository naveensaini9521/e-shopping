#!/usr/bin/env bash
# Build the shopping-mart application images from APP_ROOT (Python APIs and
# the Next.js UI) and load them into the kind cluster so no external registry
# is required. UI_ROOT overrides the UI source directory.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ROOT="${APP_ROOT:-/var/www/shopping-mart}"
UI_ROOT="${UI_ROOT:-$APP_ROOT/ui}"
CLUSTER_NAME="${CLUSTER_NAME:-shopping-mart}"
TAG="${TAG:-dev}"
mkdir -p /tmp/opencode
STAGE="$(mktemp -d /tmp/opencode/shopping-mart-build.XXXXXX)"
trap 'rm -rf "$STAGE"' EXIT

# ONLY build the product-service for now. 
# Add auth-service, cart-service, etc., when you actually create them.
SERVICES=(product-service)

mkdir -p "$STAGE/reqs" "$STAGE/services" "$STAGE/ui"

# Copy shared Python code
tar -C "$APP_ROOT" -cf - shared | tar -C "$STAGE" -xf -

for service in "${SERVICES[@]}"; do
  mkdir -p "$STAGE/services/$service"
  tar -C "$APP_ROOT/services/$service" \
    --exclude=.env --exclude=__pycache__ \
    -cf - app requirements.txt | tar -C "$STAGE/services/$service" -xf -
  cp "$APP_ROOT/services/$service/requirements.txt" "$STAGE/reqs/$service.txt"
done

cp "$REPO_ROOT/docker/requirements-extra.txt" "$STAGE/reqs/extra.txt"
cp "$REPO_ROOT/docker/sitecustomize.py" "$STAGE/sitecustomize.py"

# UI sources only (no installed dependencies or previous build output).
if [ ! -d "$UI_ROOT" ]; then
  echo "UI source not found at $UI_ROOT (set UI_ROOT to override)" >&2
  exit 1
fi
tar -C "$UI_ROOT" \
  --exclude=node_modules --exclude=.next --exclude=.git \
  --exclude=.env --exclude='.env.*' \
  -cf - . | tar -C "$STAGE/ui" -xf -
cp "$REPO_ROOT/docker/ui.Dockerfile" "$STAGE/ui/Dockerfile"

echo "Building python base image..."
docker build -f "$REPO_ROOT/docker/python-base.Dockerfile" \
  -t "shopping-mart/python-base:$TAG" "$STAGE"

echo "Building backend services..."
for service in "${SERVICES[@]}"; do
  docker build -f "$REPO_ROOT/docker/services/$service.Dockerfile" \
    -t "shopping-mart/$service:$TAG" "$STAGE"
done

echo "Building UI..."
docker build -f "$STAGE/ui/Dockerfile" \
  -t "shopping-mart/ui:$TAG" \
  --build-arg NEXT_PUBLIC_AUTH_SERVICE= \
  --build-arg NEXT_PUBLIC_CART_SERVICE= \
  --build-arg NEXT_PUBLIC_ORDER_SERVICE= \
  --build-arg NEXT_PUBLIC_PAYMENT_SERVICE= \
  --build-arg NEXT_PUBLIC_STORE_SERVICE= \
  --build-arg NEXT_PUBLIC_PRODUCT_SERVICE= \
  "$STAGE/ui"

# Build layers are not needed at runtime; reclaim space before loading images.
docker builder prune -f >/dev/null || true

IMAGES=("shopping-mart/python-base:$TAG")
for service in "${SERVICES[@]}"; do
  IMAGES+=("shopping-mart/$service:$TAG")
done
IMAGES+=("shopping-mart/ui:$TAG")

if [ "${SKIP_LOAD:-0}" -eq 0 ]; then
  for image in "${IMAGES[@]}"; do
    kind load docker-image --name "$CLUSTER_NAME" "$image"
  done
  echo "Loaded images into kind cluster '$CLUSTER_NAME':"
else
  echo "Built images locally (SKIP_LOAD=1):"
fi
printf '  - %s\n' "${IMAGES[@]}"