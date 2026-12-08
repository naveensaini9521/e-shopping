#!/usr/bin/env bash
# Import KrakenD directly into every node in a kind cluster.
# Avoids the containerd content digest error from kind load docker-image.

set -euo pipefail

CLUSTER_NAME="${CLUSTER_NAME:-shopping-mart}"
KRAKEND_IMAGE="${KRAKEND_IMAGE:-krakend:3.0.6}"

ARCHIVE="$(mktemp /tmp/krakend-image.XXXXXX)"
trap 'rm -f "$ARCHIVE"' EXIT

log() {
    echo
    echo "=========================================="
    echo "$1"
    echo "=========================================="
}

for cmd in docker kind; do
    command -v "$cmd" >/dev/null 2>&1 || {
        echo "ERROR: $cmd is not installed." >&2
        exit 1
    }
done

if ! kind get clusters | grep -Fxq "$CLUSTER_NAME"; then
    echo "ERROR: Kind cluster '$CLUSTER_NAME' does not exist." >&2
    exit 1
fi

# Resolve the expected containerd image reference.
case "$KRAKEND_IMAGE" in
    docker.io/library/*)
        EXPECTED_IMAGE="$KRAKEND_IMAGE"
        ;;
    docker.io/*)
        EXPECTED_IMAGE="$KRAKEND_IMAGE"
        ;;
    *)
        EXPECTED_IMAGE="docker.io/library/$KRAKEND_IMAGE"
        ;;
esac

if ! docker image inspect "$KRAKEND_IMAGE" >/dev/null 2>&1; then
    log "Pulling KrakenD image"
    docker pull "$KRAKEND_IMAGE"
fi

log "Exporting KrakenD image"

docker save "$KRAKEND_IMAGE" -o "$ARCHIVE"

log "Importing KrakenD into kind nodes"

# Bash 3.2 compatible (no mapfile).
NODES=()
while IFS= read -r node; do
    [ -n "$node" ] && NODES+=("$node")
done < <(kind get nodes --name "$CLUSTER_NAME")

if [ "${#NODES[@]}" -eq 0 ]; then
    echo "ERROR: No nodes found in cluster '$CLUSTER_NAME'." >&2
    exit 1
fi

for node in "${NODES[@]}"; do
    [ -n "$node" ] || continue

    echo
    echo "Importing into: $node"

    docker exec -i "$node" \
        ctr --namespace k8s.io images import - < "$ARCHIVE"

    echo "Successfully imported into $node"
done

log "Verifying KrakenD on all nodes"

for node in "${NODES[@]}"; do
    [ -n "$node" ] || continue

    echo
    echo "Node: $node"

    if docker exec "$node" ctr --namespace k8s.io images list |
        awk -v expected="$EXPECTED_IMAGE" '
            NR > 1 && $1 == expected {
                found = 1
            }
            END {
                exit !found
            }
        '; then
        echo "KrakenD image verified: $EXPECTED_IMAGE"
    else
        echo "ERROR: KrakenD image not found on $node" >&2
        echo "Available KrakenD images:"
        docker exec "$node" ctr --namespace k8s.io images list |
            grep -i krakend || true
        exit 1
    fi
done

echo
echo "KrakenD image successfully loaded and verified on all kind nodes."