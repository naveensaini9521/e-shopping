#!/usr/bin/env bash
# Build Shopping Mart application images and load them into Kind.
# Supports ARM64 (Apple Silicon) and AMD64 (Intel/AMD).
# KrakenD is handled separately by scripts/load-krakend.sh.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ROOT="${APP_ROOT:-/var/www/shopping-mart}"
UI_ROOT="${UI_ROOT:-$APP_ROOT/ui}"
CLUSTER_NAME="${CLUSTER_NAME:-shopping-mart}"
TAG="${TAG:-dev}"

# Detect Docker host architecture.
DOCKER_ARCH="$(docker info --format '{{.Architecture}}')"

case "$DOCKER_ARCH" in
    x86_64|amd64)
        TARGET_ARCH="amd64"
        ;;
    aarch64|arm64)
        TARGET_ARCH="arm64"
        ;;
    *)
        echo "Unsupported Docker architecture: $DOCKER_ARCH" >&2
        exit 1
        ;;
esac

TARGET_PLATFORM="${TARGET_PLATFORM:-linux/$TARGET_ARCH}"

echo "Detected Docker architecture: $DOCKER_ARCH"
echo "Building images for: $TARGET_PLATFORM"

mkdir -p /tmp/opencode

STAGE="$(mktemp -d /tmp/opencode/shopping-mart-build.XXXXXX)"
trap 'rm -rf "$STAGE"' EXIT

SERVICES=(
    product-service
    cart-service
    auth-service
    order-service
    payment-service
    media-service
    notification-service
    search-service
)

mkdir -p "$STAGE/reqs" "$STAGE/services" "$STAGE/ui"

# Copy shared Python code.
tar -C "$APP_ROOT" -cf - shared | tar -C "$STAGE" -xf -

# Copy backend services.
for service in "${SERVICES[@]}"; do
    mkdir -p "$STAGE/services/$service"

    tar -C "$APP_ROOT/services/$service" \
        --exclude=.env \
        --exclude=__pycache__ \
        -cf - app requirements.txt |
        tar -C "$STAGE/services/$service" -xf -

    cp "$APP_ROOT/services/$service/requirements.txt" \
        "$STAGE/reqs/$service.txt"
done

cp "$REPO_ROOT/docker/requirements-extra.txt" "$STAGE/reqs/extra.txt"
cp "$REPO_ROOT/docker/sitecustomize.py" "$STAGE/sitecustomize.py"

# Copy UI sources.
if [ ! -d "$UI_ROOT" ]; then
    echo "UI source not found at $UI_ROOT (set UI_ROOT to override)" >&2
    exit 1
fi

tar -C "$UI_ROOT" \
    --exclude=node_modules \
    --exclude=.next \
    --exclude=.git \
    --exclude=.env \
    --exclude='.env.*' \
    -cf - . |
    tar -C "$STAGE/ui" -xf -

cp "$REPO_ROOT/docker/ui.Dockerfile" "$STAGE/ui/Dockerfile"

# Build Python base image.
echo
echo "Building Python base image..."

docker build \
    --platform "$TARGET_PLATFORM" \
    -f "$REPO_ROOT/docker/python-base.Dockerfile" \
    -t "shopping-mart/python-base:$TAG" \
    "$STAGE"

# Build backend services.
echo
echo "Building backend services..."

for service in "${SERVICES[@]}"; do
    echo
    echo "Building $service..."

    docker build \
        --platform "$TARGET_PLATFORM" \
        -f "$REPO_ROOT/docker/services/$service.Dockerfile" \
        -t "shopping-mart/$service:$TAG" \
        "$STAGE"
done

# Build UI.
echo
echo "Building UI..."

docker build \
    --platform "$TARGET_PLATFORM" \
    --no-cache \
    -f "$STAGE/ui/Dockerfile" \
    -t "shopping-mart/ui:$TAG" \
    --build-arg NEXT_PUBLIC_AUTH_SERVICE= \
    --build-arg NEXT_PUBLIC_CART_SERVICE= \
    --build-arg NEXT_PUBLIC_ORDER_SERVICE= \
    --build-arg NEXT_PUBLIC_PAYMENT_SERVICE= \
    --build-arg NEXT_PUBLIC_STORE_SERVICE= \
    --build-arg NEXT_PUBLIC_PRODUCT_SERVICE= \
    --build-arg NEXT_PUBLIC_MEDIA_SERVICE= \
    --build-arg NEXT_PUBLIC_SEARCH_SERVICE= \
    --build-arg NEXT_PUBLIC_NOTIFICATION_SERVICE= \
    "$STAGE/ui"

# Prepare application images for Kind.
# KrakenD is intentionally excluded.
IMAGES=("shopping-mart/python-base:$TAG")

for service in "${SERVICES[@]}"; do
    IMAGES+=("shopping-mart/$service:$TAG")
done

IMAGES+=("shopping-mart/ui:$TAG")

# Load application images into Kind.
if [ "${SKIP_LOAD:-0}" -eq 0 ]; then
    echo
    echo "Loading application images into Kind cluster: $CLUSTER_NAME"

    if ! kind get clusters | grep -Fxq "$CLUSTER_NAME"; then
        echo "Kind cluster '$CLUSTER_NAME' does not exist." >&2
        exit 1
    fi

    for image in "${IMAGES[@]}"; do
        echo
        echo "Loading $image..."

        kind load docker-image \
            --name "$CLUSTER_NAME" \
            "$image"
    done

    echo
    echo "Application images loaded into Kind cluster '$CLUSTER_NAME'."
else
    echo
    echo "Built application images locally (SKIP_LOAD=1)."
fi

echo
echo "Image architecture: $TARGET_PLATFORM"

echo
echo "Application images:"
printf '  - %s\n' "${IMAGES[@]}"

echo
echo "Image build completed."
echo "KrakenD image loading is handled separately by scripts/load-krakend.sh."