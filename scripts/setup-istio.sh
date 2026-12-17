
#!/usr/bin/env bash
# Install and configure Istio for the Shopping Mart Kind cluster.
#
# Responsibilities:
#   1. Verify Kind cluster and prerequisites.
#   2. Preload Istio images into every Kind node.
#   3. Install/reconcile Istio control plane.
#   4. Configure Istio ingress gateway on host ports 80/443.
#   5. Install Keycloak operator.
#   6. Enable automatic sidecar injection.
#   7. Apply Kubernetes and Istio manifests.
#   8. Restart existing application Deployments.
#   9. Verify Envoy sidecars and Istio proxy status.
#
# PostgreSQL, Redis and Kafka StatefulSets are not restarted.

set -euo pipefail

# ==============================================================================
# Configuration
# ==============================================================================

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CLUSTER_NAME="${CLUSTER_NAME:-shopping-mart}"
NAMESPACE="${NAMESPACE:-shopping-mart}"

ISTIO_VERSION="${ISTIO_VERSION:-1.32.0}"
ISTIO_HOME="${ISTIO_HOME:-$REPO_ROOT/istio-$ISTIO_VERSION}"
ISTIOCTL="$ISTIO_HOME/bin/istioctl"

ISTIO_MANIFEST="$REPO_ROOT/k8s/istio"
K8S_MANIFEST="$REPO_ROOT/k8s"

KEYCLOAK_OPERATOR_VERSION="${KEYCLOAK_OPERATOR_VERSION:-26.0.0}"
KEYCLOAK_RESOURCES_URL="${KEYCLOAK_RESOURCES_URL:-https://raw.githubusercontent.com/keycloak/keycloak-k8s-resources/$KEYCLOAK_OPERATOR_VERSION/kubernetes}"


# ==============================================================================
# Temporary directories
# ==============================================================================

mkdir -p /tmp/opencode

IMAGE_STAGE="$(mktemp -d /tmp/opencode/istio-images.XXXXXX)"
trap 'rm -rf "$IMAGE_STAGE"' EXIT

# ==============================================================================
# Helper functions
# ==============================================================================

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
# 1. Prerequisites
# ==============================================================================

log "[1/9] Checking prerequisites"

for cmd in docker kind kubectl; do
    command -v "$cmd" >/dev/null 2>&1 ||
        die "$cmd is not installed."
done

docker info >/dev/null 2>&1 ||
    die "Docker is not running."

kind get clusters | grep -Fxq "$CLUSTER_NAME" ||
    die "Kind cluster '$CLUSTER_NAME' does not exist. Run setup.sh first."

kubectl config use-context "kind-$CLUSTER_NAME" >/dev/null

[[ -x "$ISTIOCTL" ]] ||
    die "istioctl not found or not executable at $ISTIOCTL"

ISTIOCTL_CLIENT_VERSION="$(
    "$ISTIOCTL" version --remote=false 2>/dev/null |
        awk '/^client version:/ {print $3; exit}'
)"

[[ -n "$ISTIOCTL_CLIENT_VERSION" ]] ||
    die "Unable to determine istioctl client version."

[[ "$ISTIOCTL_CLIENT_VERSION" == "$ISTIO_VERSION" ]] ||
    die "Istio version mismatch. Expected $ISTIO_VERSION, found $ISTIOCTL_CLIENT_VERSION."

echo "istioctl version: $ISTIOCTL_CLIENT_VERSION"

[[ -f "$K8S_MANIFEST/kustomization.yaml" ]] ||
    die "Root Kubernetes kustomization.yaml not found."

[[ -f "$ISTIO_MANIFEST/kustomization.yaml" ]] ||
    die "Istio kustomization.yaml not found."

kubectl wait \
    --for=condition=Ready \
    nodes \
    --all \
    --timeout=180s

NODES="$(kind get nodes --name "$CLUSTER_NAME")"

[[ -n "$NODES" ]] ||
    die "No Kind nodes found."

# Detect the architecture used by the Kind Kubernetes nodes.
NODE_ARCHES="$(
    kubectl get nodes \
        -o jsonpath='{range .items[*]}{.status.nodeInfo.architecture}{"\n"}{end}' |
        sort -u
)"

[[ -n "$NODE_ARCHES" ]] ||
    die "Could not detect Kind node architecture."

# All nodes must use the same architecture for this image-loading workflow.
if [[ "$(printf '%s\n' "$NODE_ARCHES" | wc -l | tr -d ' ')" -ne 1 ]]; then
    die "Mixed Kind node architectures detected: $NODE_ARCHES"
fi

case "$NODE_ARCHES" in
    arm64|aarch64)
        TARGET_ARCH="arm64"
        ;;
    amd64|x86_64)
        TARGET_ARCH="amd64"
        ;;
    *)
        die "Unsupported Kind node architecture: $NODE_ARCHES"
        ;;
esac

TARGET_PLATFORM="linux/$TARGET_ARCH"

echo "Kind node architecture: $TARGET_ARCH"
echo "Istio image platform: $TARGET_PLATFORM"

echo "Cluster: $CLUSTER_NAME"
echo "Istio version: $ISTIO_VERSION"
echo "Namespace: $NAMESPACE"

# 2. Preload Istio images into every Kind node

log "[2/9] Preloading Istio images into Kind nodes"

IMAGES=(
    "docker.io/istio/pilot:$ISTIO_VERSION"
    "docker.io/istio/proxyv2:$ISTIO_VERSION"
    "docker.io/library/busybox:1.28"
)


for image in "${IMAGES[@]}"; do
    echo
    echo "Preparing image: $image"
    echo "Target platform: $TARGET_PLATFORM"

    LOCAL_PLATFORM="$(
        docker image inspect \
            --format '{{.Os}}/{{.Architecture}}' \
            "$image" 2>/dev/null || true
    )"

    if [[ "$LOCAL_PLATFORM" != "$TARGET_PLATFORM" ]]; then
        echo "Image missing or wrong architecture."
        echo "Pulling $image for $TARGET_PLATFORM..."

        docker pull --platform="$TARGET_PLATFORM" "$image"
    else
        echo "Correct image already exists: $LOCAL_PLATFORM"
    fi

    # Verify architecture after pulling.
    ACTUAL_PLATFORM="$(
        docker image inspect \
            --format '{{.Os}}/{{.Architecture}}' \
            "$image"
    )"

    if [[ "$ACTUAL_PLATFORM" != "$TARGET_PLATFORM" ]]; then
        die "Architecture mismatch for $image. Expected $TARGET_PLATFORM, got $ACTUAL_PLATFORM"
    fi

    IMAGE_FILE="$IMAGE_STAGE/$(echo "$image" | tr '/:' '__').tar"

    echo "Exporting $image..."
    docker save "$image" -o "$IMAGE_FILE"

    while IFS= read -r node; do
        [[ -n "$node" ]] || continue

        echo "Importing $image into $node..."

        docker exec -i "$node" \
            ctr -n k8s.io images import \
            --snapshotter=overlayfs - < "$IMAGE_FILE"

    done <<< "$NODES"

    rm -f "$IMAGE_FILE"

    echo "Successfully imported $image ($TARGET_PLATFORM)."
done

echo
echo "Istio images imported into all Kind nodes."


# ==============================================================================
# 3. Install/reconcile Istio control plane
# ==============================================================================

log "[3/9] Checking and reconciling Istio control plane"

ISTIOD_EXISTS=false

if kubectl -n istio-system get deployment istiod >/dev/null 2>&1; then
    ISTIOD_EXISTS=true
fi

if [[ "$ISTIOD_EXISTS" == true ]]; then
    echo "Existing Istio installation detected."

    if kubectl -n istio-system rollout status deployment/istiod \
        --timeout=10s >/dev/null 2>&1; then

        echo "Istiod is already healthy."
        echo "Checking whether Istio configuration needs reconciliation..."

    else
        echo "Istiod is unhealthy. Reconciliation required."
    fi
else
    echo "Istio is not installed. Installation required."
fi

# istioctl install is idempotent and reconciles the desired configuration.
# It does not create a duplicate Istio installation.
"$ISTIOCTL" install \
    --set profile=default \
    --set values.global.imagePullPolicy=IfNotPresent \
    -y

kubectl -n istio-system rollout status deployment/istiod \
    --timeout=240s

echo "Istio control plane is ready."


# ==============================================================================
# 4. Configure ingress gateway
# ==============================================================================

log "[4/9] Configuring Istio ingress gateway"

# Ensure the Kind control-plane node is eligible for the ingress gateway.
CONTROL_PLANE_NODES="$(
    kubectl get nodes \
        -l node-role.kubernetes.io/control-plane \
        -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}'
)"

[[ -n "$CONTROL_PLANE_NODES" ]] ||
    die "No Kubernetes control-plane node found."

while IFS= read -r node; do
    [[ -n "$node" ]] || continue

    kubectl label node "$node" ingress-ready=true --overwrite
done <<< "$CONTROL_PLANE_NODES"

# Avoid conflict with NGINX using host port 80.
if kubectl -n ingress-nginx \
    get deployment ingress-nginx-controller >/dev/null 2>&1; then

    echo "Scaling down NGINX ingress controller..."

    kubectl -n ingress-nginx \
        scale deployment ingress-nginx-controller --replicas=0
fi

# Patch Istio ingress gateway to use Kind host ports 80 and 443.
if kubectl -n istio-system \
    get deployment istio-ingressgateway >/dev/null 2>&1; then

    kubectl -n istio-system patch deployment istio-ingressgateway \
        --type=strategic \
        -p='{
          "spec":{
            "template":{
              "spec":{
                "nodeSelector":{
                  "ingress-ready":"true"
                },
                "tolerations":[
                  {
                    "key":"node-role.kubernetes.io/control-plane",
                    "operator":"Exists",
                    "effect":"NoSchedule"
                  }
                ],
                "containers":[
                  {
                    "name":"istio-proxy",
                    "ports":[
                      {
                        "containerPort":8080,
                        "hostPort":80,
                        "name":"http2",
                        "protocol":"TCP"
                      },
                      {
                        "containerPort":8443,
                        "hostPort":443,
                        "name":"https",
                        "protocol":"TCP"
                      }
                    ]
                  }
                ]
              }
            }
          }
        }'

else
    die "Istio ingress gateway deployment was not created."
fi

kubectl -n istio-system rollout status \
    deployment/istio-ingressgateway \
    --timeout=240s

echo
echo "Istio ingress gateway configured."

# ==============================================================================
# 5. Install Keycloak operator
# ==============================================================================

log "[5/9] Installing Keycloak operator"

kubectl create namespace "$NAMESPACE" \
    --dry-run=client -o yaml | kubectl apply -f -

# Install CRDs if they are not already available.
if ! kubectl get crd keycloaks.k8s.keycloak.org >/dev/null 2>&1 ||
   ! kubectl get crd keycloakrealmimports.k8s.keycloak.org >/dev/null 2>&1; then

    echo "Installing Keycloak CRDs..."

    kubectl apply -f \
        "$KEYCLOAK_RESOURCES_URL/keycloaks.k8s.keycloak.org-v1.yml"

    kubectl apply -f \
        "$KEYCLOAK_RESOURCES_URL/keycloakrealmimports.k8s.keycloak.org-v1.yml"
fi

kubectl wait \
    --for=condition=Established \
    crd/keycloaks.k8s.keycloak.org \
    crd/keycloakrealmimports.k8s.keycloak.org \
    --timeout=120s

if ! kubectl -n "$NAMESPACE" \
    get deployment keycloak-operator >/dev/null 2>&1; then

    echo "Installing Keycloak operator..."

    kubectl apply -n "$NAMESPACE" \
        -f "$KEYCLOAK_RESOURCES_URL/kubernetes.yml"
fi

# Prevent the operator itself from receiving an Envoy sidecar.
# The operator manages Keycloak resources and does not need application traffic
# interception for this setup.
kubectl -n "$NAMESPACE" patch deployment keycloak-operator \
    --type=merge \
    -p='{
      "spec":{
        "template":{
          "metadata":{
            "annotations":{
              "sidecar.istio.io/inject":"false"
            }
          }
        }
      }
    }'

kubectl -n "$NAMESPACE" rollout status \
    deployment/keycloak-operator \
    --timeout=240s

echo "Keycloak operator is ready."

# ==============================================================================
# 6. Enable automatic sidecar injection
# ==============================================================================

log "[6/9] Enabling Istio sidecar injection"

kubectl label namespace "$NAMESPACE" \
    istio-injection=enabled \
    --overwrite

echo
echo "Automatic Envoy sidecar injection enabled for namespace: $NAMESPACE"

# ==============================================================================
# 7. Apply Kubernetes and Istio manifests
# ==============================================================================

log "[7/9] Applying Kubernetes and Istio manifests"

echo "Applying application Kubernetes manifests..."

kubectl apply -k "$K8S_MANIFEST"

echo
echo "Applying Istio manifests..."

kubectl apply -k "$ISTIO_MANIFEST"

# ==============================================================================
# 8. Restart application Deployments (best-effort)
# ==============================================================================

log "[8/9] Restarting application Deployments"

# Deployments we deliberately skip here:
#  - keycloak-operator: not part of the mesh, no sidecar
#  - meilisearch / minio / mailhog: infra, single-RWO PVC, restarted elsewhere
#  - tracking-service: currently crashing on import; fix separately
SKIP_DEPLOYMENTS="keycloak-operator meilisearch minio mailhog tracking-service krakend"

DEPLOYMENTS="$(
    kubectl get deployments \
        -n "$NAMESPACE" \
        -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}'
)"

if [[ -z "$DEPLOYMENTS" ]]; then
    echo "No application Deployments found."
else
    while IFS= read -r deploy; do
        [[ -n "$deploy" ]] || continue

        # Skip infrastructure / known-broken deployments
        if [[ " $SKIP_DEPLOYMENTS " == *" $deploy "* ]]; then
            echo "Skipping deployment: $deploy"
            continue
        fi

        echo
        echo "Restarting deployment: $deploy"

        kubectl -n "$NAMESPACE" \
            rollout restart "deployment/$deploy"

        # Best effort: do NOT abort the whole script if a rollout stalls.
        if ! kubectl -n "$NAMESPACE" \
            rollout status "deployment/$deploy" \
            --timeout=120s; then
            echo "WARNING: rollout for deployment/$deploy did not complete in 120s — continuing." >&2
        fi

    done <<< "$DEPLOYMENTS"
fi
# ==============================================================================
# 9. Final verification
# ==============================================================================

log "[9/9] Final verification"

echo
echo "========== KIND NODES =========="
kubectl get nodes -o wide

echo
echo "========== ISTIO PODS =========="
kubectl get pods -n istio-system -o wide

echo
echo "========== APPLICATION PODS =========="
kubectl get pods -n "$NAMESPACE" -o wide

echo
echo "========== APPLICATION DEPLOYMENTS =========="
kubectl get deployments -n "$NAMESPACE"

echo
echo "========== APPLICATION STATEFULSETS =========="
kubectl get statefulsets -n "$NAMESPACE"

echo
echo "========== KUBERNETES SERVICES =========="
kubectl get services -n "$NAMESPACE"

echo
echo "========== SERVICE ENDPOINTS =========="
kubectl get endpoints -n "$NAMESPACE"

echo
echo "========== ISTIO PROXY STATUS =========="
"$ISTIOCTL" proxy-status

echo
echo "========== INJECTION LABEL =========="
kubectl get namespace "$NAMESPACE" \
    --show-labels

echo
echo "=================================================="
echo " ISTIO SETUP FINISHED"
echo "=================================================="
echo
echo "Cluster: $CLUSTER_NAME"
echo "Namespace: $NAMESPACE"
echo "Application URL: http://shopping-mart.local"
echo "Istiod: istiod.istio-system.svc"
echo "Envoy sidecars: enabled through namespace injection"
echo
echo "NOTE: Kind config must map host ports 80 and 443"
echo "to the ingress-ready control-plane node."
echo
