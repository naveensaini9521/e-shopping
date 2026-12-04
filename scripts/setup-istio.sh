
#!/usr/bin/env bash
# Install and configure Istio for the Shopping Mart Kind cluster.
#
# Responsibilities:
#   1. Verify Kind cluster and prerequisites.
#   2. Preload Istio images into every Kind node.
#   3. Install Istio control plane.
#   4. Configure Istio ingress gateway on host ports 80/443.
#   5. Enable sidecar injection in shopping-mart namespace.
#   6. Apply Kubernetes and Istio manifests.
#   7. Restart existing application deployments.
#   8. Verify the installation.
#
# PostgreSQL, Redis and Kafka are not manually restarted here.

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

# Docker config directory used for image pulls.
DOCKER_CONFIG="${DOCKER_CONFIG:-/tmp/opencode/docker-empty}"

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

log "[1/8] Checking prerequisites"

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
    die "istioctl not found at $ISTIOCTL"

[[ -d "$K8S_MANIFEST" ]] ||
    die "Kubernetes manifest directory not found: $K8S_MANIFEST"

[[ -d "$ISTIO_MANIFEST" ]] ||
    die "Istio manifest directory not found: $ISTIO_MANIFEST"

kubectl wait \
    --for=condition=Ready \
    nodes \
    --all \
    --timeout=180s

NODES="$(kind get nodes --name "$CLUSTER_NAME")"

[[ -n "$NODES" ]] ||
    die "No Kind nodes found."

echo "Cluster: $CLUSTER_NAME"
echo "Istio version: $ISTIO_VERSION"
echo "Namespace: $NAMESPACE"

# ==============================================================================
# 2. Preload Istio images into every Kind node
# ==============================================================================

log "[2/8] Preloading Istio images into Kind nodes"

IMAGES=(
    "docker.io/istio/pilot:$ISTIO_VERSION"
    "docker.io/istio/proxyv2:$ISTIO_VERSION"
    "docker.io/library/busybox:1.28"
)

for image in "${IMAGES[@]}"; do
    echo
    echo "Preparing image: $image"

    if ! docker image inspect "$image" >/dev/null 2>&1; then
        echo "Pulling $image..."

        mkdir -p "$DOCKER_CONFIG"

        DOCKER_CONFIG="$DOCKER_CONFIG" \
            docker pull --platform=linux/amd64 "$image"
    fi

    IMAGE_FILE="$IMAGE_STAGE/$(echo "$image" | tr '/:' '__').tar"

    echo "Exporting image..."
    docker save "$image" -o "$IMAGE_FILE"

    while IFS= read -r node; do
        [[ -n "$node" ]] || continue

        echo "Importing $image into $node..."

        docker exec -i "$node" \
            ctr -n k8s.io images import \
            --snapshotter=overlayfs - < "$IMAGE_FILE"

    done <<< "$NODES"

    rm -f "$IMAGE_FILE"
done

echo
echo "Istio images imported into all Kind nodes."

# ==============================================================================
# 3. Install Istio control plane
# ==============================================================================

log "[3/8] Installing Istio control plane"

if kubectl get namespace istio-system >/dev/null 2>&1 &&
   kubectl -n istio-system get deployment istiod >/dev/null 2>&1; then

    echo "Istio control plane already exists."

else

    echo "Installing Istio..."

    "$ISTIOCTL" install \
        --set profile=default \
        --set values.global.imagePullPolicy=IfNotPresent \
        -y

fi

kubectl -n istio-system rollout status \
    deployment/istiod \
    --timeout=240s

# ==============================================================================
# 4. Configure ingress gateway
# ==============================================================================

log "[4/8] Configuring Istio ingress gateway"

# Avoid conflict with NGINX using host port 80.
if kubectl -n ingress-nginx \
    get deployment ingress-nginx-controller >/dev/null 2>&1; then

    echo "Scaling down NGINX ingress controller..."

    kubectl -n ingress-nginx \
        scale deployment ingress-nginx-controller --replicas=0

fi

GATEWAY_PATCH='[
  {
    "op":"add",
    "path":"/spec/template/spec/nodeSelector",
    "value":{"ingress-ready":"true"}
  },
  {
    "op":"add",
    "path":"/spec/template/spec/containers/0/ports",
    "value":[
      {"containerPort":8080,"hostPort":80,"name":"http2"},
      {"containerPort":8443,"hostPort":443,"name":"https"}
    ]
  },
  {
    "op":"add",
    "path":"/spec/template/spec/tolerations",
    "value":[
      {
        "key":"node-role.kubernetes.io/control-plane",
        "operator":"Exists",
        "effect":"NoSchedule"
      }
    ]
  }
]'

# Apply the patch only if the gateway exists.
if kubectl -n istio-system \
    get deployment istio-ingressgateway >/dev/null 2>&1; then

    # Use merge patch so reruns do not fail when fields already exist.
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
                      {"containerPort":8080,"hostPort":80,"name":"http2","protocol":"TCP"},
                      {"containerPort":8443,"hostPort":443,"name":"https","protocol":"TCP"}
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

# ==============================================================================
# 5. Enable sidecar injection
# ==============================================================================

log "[5/8] Enabling Istio sidecar injection"

kubectl create namespace "$NAMESPACE" \
    --dry-run=client -o yaml | kubectl apply -f -

kubectl label namespace "$NAMESPACE" \
    istio-injection=enabled \
    --overwrite

# ==============================================================================
# 6. Apply Kubernetes and Istio manifests
# ==============================================================================

log "[6/8] Applying Kubernetes manifests"

kubectl apply -k "$K8S_MANIFEST"

echo
echo "Applying Istio manifests..."

kubectl apply -k "$ISTIO_MANIFEST"

# ==============================================================================
# 7. Restart existing application deployments
# ==============================================================================

log "[7/8] Restarting application deployments"

# Only restart application Deployments that actually exist.
# StatefulSets (PostgreSQL, Redis and Kafka) are deliberately not restarted.

APPLICATION_DEPLOYMENTS=(
    ui
    product-service
    auth-service
    cart-service
    order-service
    payment-service
    store-service
)

for deploy in "${APPLICATION_DEPLOYMENTS[@]}"; do

    if kubectl -n "$NAMESPACE" \
        get deployment "$deploy" >/dev/null 2>&1; then

        echo
        echo "Restarting $deploy..."

        kubectl -n "$NAMESPACE" \
            rollout restart "deployment/$deploy"

        kubectl -n "$NAMESPACE" \
            rollout status "deployment/$deploy" \
            --timeout=240s

    else
        echo "Skipping $deploy: deployment does not exist."
    fi

done

# ==============================================================================
# 8. Final verification
# ==============================================================================

log "[8/8] Final verification"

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
echo "=================================================="
echo " ISTIO SETUP FINISHED"
echo "=================================================="
echo
echo "Cluster: $CLUSTER_NAME"
echo "Namespace: $NAMESPACE"
echo "Application URL: http://shopping-mart.local"
echo
