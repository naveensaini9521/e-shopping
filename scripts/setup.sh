#!/usr/bin/env bash
# Complete Shopping Mart local infrastructure setup.
# Creates Kind, builds and loads images, installs Istio,
# deploys Kubernetes manifests, configures KrakenD, and maps the local domain.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

APP_ROOT="${APP_ROOT:-$REPO_ROOT}"
CLUSTER_NAME="${CLUSTER_NAME:-shopping-mart}"
TAG="${TAG:-dev}"

KIND_CONFIG="${KIND_CONFIG:-$REPO_ROOT/infrastructure/kind/kind-config.yaml}"
KRAKEND_IMAGE="${KRAKEND_IMAGE:-krakend:3.0.6}"

BUILD_SCRIPT="$REPO_ROOT/scripts/build-images.sh"
ISTIO_SCRIPT="$REPO_ROOT/scripts/setup-istio.sh"
KRAKEND_LOADER="$REPO_ROOT/scripts/load-krakend.sh"
LOCAL_DOMAIN_SCRIPT="$REPO_ROOT/scripts/setup-local-domain.sh"
KEYCLOAK_SCRIPT="$REPO_ROOT/scripts/setup-keycloak.sh"
KRAKEND_DIR="$REPO_ROOT/k8s/krakend"
NAMESPACE="${NAMESPACE:-shopping-mart}"

SKIP_BUILD=0

for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    -h|--help)
      echo "Usage: $0 [--skip-build]"
      echo "  --skip-build  Reuse existing application images."
      echo "                KrakenD is still loaded into kind."
      exit 0
      ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

log() {
  echo
  echo "=========================================="
  echo " $1"
  echo "=========================================="
}

# 1. Check prerequisites
log "[1/11] Checking prerequisites"

for cmd in docker kind kubectl; do
  command -v "$cmd" >/dev/null 2>&1 || { echo "ERROR: $cmd is not installed." >&2; exit 1; }
done

docker info >/dev/null 2>&1 || { echo "ERROR: Docker is not running." >&2; exit 1; }
[[ -f "$KIND_CONFIG" ]] || { echo "ERROR: Kind config not found: $KIND_CONFIG" >&2; exit 1; }

MINIO_SCRIPT="$REPO_ROOT/scripts/setup-minio.sh"

for script in \
    "$BUILD_SCRIPT" \
    "$ISTIO_SCRIPT" \
    "$KRAKEND_LOADER" \
    "$LOCAL_DOMAIN_SCRIPT" \
    "$MINIO_SCRIPT" \
    "$KEYCLOAK_SCRIPT"; do

    [[ -x "$script" ]] ||
        { echo "ERROR: Script missing or not executable: $script" >&2; exit 1; }
done

[[ -f "$KRAKEND_DIR/kustomization.yaml" ]] || { echo "ERROR: KrakenD manifests not found in $KRAKEND_DIR" >&2; exit 1; }

# 2. Create or reuse Kind cluster
log "[2/11] Checking Kind cluster"

if kind get clusters | grep -Fxq "$CLUSTER_NAME"; then
  echo "Cluster '$CLUSTER_NAME' already exists. Reusing it."
else
  echo "Creating Kind cluster '$CLUSTER_NAME'..."
  kind create cluster --name "$CLUSTER_NAME" --config "$KIND_CONFIG" --wait 5m
fi

kubectl config use-context "kind-$CLUSTER_NAME"
kubectl cluster-info

# 3. Wait for Kubernetes nodes
log "[3/11] Waiting for Kubernetes nodes"
kubectl wait --for=condition=Ready nodes --all --timeout=180s
kubectl get nodes -o wide

# 4. Build and load application images
log "[4/11] Building and loading application images"
if [ "$SKIP_BUILD" -eq 1 ]; then
  echo "Skipping application image build."
else
  APP_ROOT="$APP_ROOT" CLUSTER_NAME="$CLUSTER_NAME" TAG="$TAG" "$BUILD_SCRIPT"
fi

# Always load KrakenD using the direct containerd importer.
log "Loading KrakenD image"
CLUSTER_NAME="$CLUSTER_NAME" KRAKEND_IMAGE="$KRAKEND_IMAGE" "$KRAKEND_LOADER"

# 5. Install Istio
log "[5/11] Installing Istio"
CLUSTER_NAME="$CLUSTER_NAME" \
NAMESPACE="$NAMESPACE" \
"$ISTIO_SCRIPT"

# 6. Deploy KrakenD API Gateway
log "[6/11] Deploying KrakenD API Gateway"
kubectl apply -k "$KRAKEND_DIR"
kubectl rollout status deployment/krakend -n "$NAMESPACE" --timeout=180s

# 7. Deploy and Configure MinIO
log "[7/11] Deploying and Configuring MinIO"
kubectl apply -f "$REPO_ROOT/k8s/statefulsets/minio.yaml"
kubectl -n "$NAMESPACE" rollout status deployment/minio --timeout=180s
"$REPO_ROOT/scripts/setup-minio.sh"

# 8. Map local domain
log "[8/11] Mapping local domain"
"$REPO_ROOT/scripts/setup-local-domain.sh" || echo "WARNING: Failed to map local domain. You may need to add it to /etc/hosts manually."

# 9. Verify application workloads
log "[9/11] Checking application workloads"
kubectl get pods -n "$NAMESPACE" -o wide
kubectl get services -n "$NAMESPACE"
kubectl get deployments -n "$NAMESPACE"

# 10. Configure Keycloak
log "[10/11] Setting up Keycloak Realm, Clients, and Roles"

echo "Waiting for Keycloak pod to become Ready..."

kubectl wait \
  --for=condition=Ready \
  pod \
  -l app=keycloak \
  -n "$NAMESPACE" \
  --timeout=300s

"$KEYCLOAK_SCRIPT"


echo
echo "Restarting UI and Order Service to pick up new Keycloak secrets..."

kubectl -n "$NAMESPACE" rollout restart deployment/ui
kubectl -n "$NAMESPACE" rollout restart deployment/order-service

# Best effort: don't fail the whole script if the UI is still rolling out
if ! kubectl -n "$NAMESPACE" rollout status deployment/ui --timeout=120s; then
  echo "WARNING: UI rollout incomplete after 120s." >&2
fi
if ! kubectl -n "$NAMESPACE" rollout status deployment/order-service --timeout=120s; then
  echo "WARNING: order-service rollout incomplete after 120s." >&2
fi

echo "Services restarted."

# 10. Verify Istio
log "[11/11] Checking Istio"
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
echo "Keycloak Admin: http://shopping-mart.local/admin/master/console/"
echo "KrakenD: krakend-service.$NAMESPACE.svc.cluster.local:8080"
echo "MinIO Console: http://localhost:9001 (requires port-forward)"
echo