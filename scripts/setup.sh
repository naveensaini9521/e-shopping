
#!/usr/bin/env bash
# Complete Shopping Mart local infrastructure setup.
# Creates Kind, builds and loads images, installs Istio and deploys manifests.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ROOT="${APP_ROOT:-/var/www/shopping-mart}"
CLUSTER_NAME="${CLUSTER_NAME:-shopping-mart}"
TAG="${TAG:-dev}"
KIND_CONFIG="${KIND_CONFIG:-$REPO_ROOT/infrastructure/kind/kind-config.yaml}"

BUILD_SCRIPT="$REPO_ROOT/scripts/build-images.sh"
ISTIO_SCRIPT="$REPO_ROOT/scripts/setup-istio.sh"

echo
echo "=========================================="
echo " SHOPPING MART - COMPLETE SETUP"
echo "=========================================="

# 1. Check required commands
echo
echo "[1/7] Checking prerequisites..."

for cmd in docker kind kubectl; do
    command -v "$cmd" >/dev/null 2>&1 || {
        echo "ERROR: $cmd is not installed." >&2
        exit 1
    }
done

docker info >/dev/null 2>&1 || {
    echo "ERROR: Docker is not running." >&2
    exit 1
}

[[ -f "$KIND_CONFIG" ]] || {
    echo "ERROR: Kind config not found: $KIND_CONFIG" >&2
    exit 1
}

[[ -x "$BUILD_SCRIPT" ]] || {
    echo "ERROR: build-images.sh is missing or not executable." >&2
    exit 1
}

[[ -x "$ISTIO_SCRIPT" ]] || {
    echo "ERROR: setup-istio.sh is missing or not executable." >&2
    exit 1
}

# 2. Create Kind cluster if needed
echo
echo "[2/7] Checking Kind cluster..."

if kind get clusters | grep -Fxq "$CLUSTER_NAME"; then
    echo "Cluster '$CLUSTER_NAME' already exists. Reusing it."
else
    echo "Creating Kind cluster '$CLUSTER_NAME'..."

    kind create cluster \
        --name "$CLUSTER_NAME" \
        --config "$KIND_CONFIG" \
        --wait 5m
fi

kubectl config use-context "kind-$CLUSTER_NAME"

# 3. Wait for all nodes
echo
echo "[3/7] Waiting for Kubernetes nodes..."

kubectl wait \
    --for=condition=Ready \
    nodes \
    --all \
    --timeout=180s

kubectl get nodes -o wide

# 4. Build and load application images
echo
echo "[4/7] Building and loading application images..."

APP_ROOT="$APP_ROOT" \
CLUSTER_NAME="$CLUSTER_NAME" \
TAG="$TAG" \
"$BUILD_SCRIPT"

# 5. Install Istio and deploy Kubernetes manifests
echo
echo "[5/7] Installing Istio and deploying manifests..."

CLUSTER_NAME="$CLUSTER_NAME" \
"$ISTIO_SCRIPT"

# 6. Verify Kubernetes workloads
echo
echo "[6/7] Checking application workloads..."

kubectl get pods -n shopping-mart -o wide
kubectl get services -n shopping-mart
kubectl get deployments -n shopping-mart

# 7. Verify Istio
echo
echo "[7/7] Checking Istio..."

kubectl get pods -n istio-system
kubectl get svc -n istio-system

echo
echo "=========================================="
echo " SHOPPING MART SETUP COMPLETED"
echo "=========================================="
echo
echo "Cluster: $CLUSTER_NAME"
echo "Context: kind-$CLUSTER_NAME"
echo "Application: http://shopping-mart.local"
echo
