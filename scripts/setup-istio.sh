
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
    die "istioctl not found at $ISTIOCTL"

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

echo "Cluster: $CLUSTER_NAME"
echo "Istio version: $ISTIO_VERSION"
echo "Namespace: $NAMESPACE"

# ==============================================================================
# 2. Preload Istio images into every Kind node
# ==============================================================================

log "[2/9] Preloading Istio images into Kind nodes"

IMAGES=(
    "docker.io/istio/pilot:$ISTIO_VERSION"
    "docker.io/istio/proxyv2:$ISTIO_VERSION"
    "docker.io/library/busybox:1.28"
)

mkdir -p "$DOCKER_CONFIG"

for image in "${IMAGES[@]}"; do
    echo
    echo "Preparing image: $image"

    if ! docker image inspect "$image" >/dev/null 2>&1; then
        echo "Pulling $image..."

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
# 3. Install/reconcile Istio control plane


log "[3/9] Checking Istio control plane"

if kubectl -n istio-system get deployment istiod >/dev/null 2>&1 &&
   kubectl -n istio-system rollout status deployment/istiod \
       --timeout=10s >/dev/null 2>&1; then

    echo "Istiod is already healthy. Skipping installation."

else
    echo "Istiod is missing or unhealthy. Installing/reconciling Istio..."

    "$ISTIOCTL" install \
        --set profile=default \
        --set values.global.imagePullPolicy=IfNotPresent \
        -y

    kubectl -n istio-system rollout status deployment/istiod \
        --timeout=240s
fi

echo "Istiod is ready."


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
# 8. Restart existing application Deployments
# ==============================================================================

log "[8/9] Restarting application Deployments"

# Restart all existing application Deployments so their pods are recreated
# with Envoy sidecars.
#
# StatefulSets are deliberately excluded. The Keycloak operator is excluded.
# Newly created Deployments already receive sidecars through namespace injection.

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

        if [[ "$deploy" == "keycloak-operator" ]]; then
            echo "Skipping keycloak-operator."
            continue
        fi

        echo
        echo "Restarting deployment: $deploy"

        kubectl -n "$NAMESPACE" \
            rollout restart "deployment/$deploy"

        kubectl -n "$NAMESPACE" \
            rollout status "deployment/$deploy" \
            --timeout=240s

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
