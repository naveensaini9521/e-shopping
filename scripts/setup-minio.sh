
#!/usr/bin/env bash
# Configure MinIO: Creates the 'products' bucket and makes it public.

set -euo pipefail

NAMESPACE="${NAMESPACE:-shopping-mart}"
MINIO_SVC="minio"
MINIO_PORT=9000
LOCAL_PORT=9000

ADMIN_USER="${MINIO_ROOT_USER:-admin}"
ADMIN_PASS="${MINIO_ROOT_PASSWORD:-admin123}"

PF_PID=""

log() {
  echo
  echo "=========================================="
  echo " $1"
  echo "=========================================="
}

cleanup() {
  if [[ -n "$PF_PID" ]]; then
    kill "$PF_PID" 2>/dev/null || true
    wait "$PF_PID" 2>/dev/null || true
  fi
  rm -f /tmp/minio-port-forward.log
}

trap cleanup EXIT

log "[MinIO] Checking prerequisites"

if ! command -v kubectl >/dev/null 2>&1; then
  echo "ERROR: kubectl is not installed." >&2
  exit 1
fi

if ! command -v mc >/dev/null 2>&1; then
  echo "ERROR: MinIO Client (mc) is not installed." >&2
  echo "Install mc before running this script." >&2
  exit 1
fi

log "[MinIO] Waiting for MinIO to be ready"

kubectl -n "$NAMESPACE" wait \
  --for=condition=available \
  deployment/minio \
  --timeout=180s

log "[MinIO] Starting port-forward"

kubectl -n "$NAMESPACE" port-forward \
  "svc/$MINIO_SVC" \
  "$LOCAL_PORT:$MINIO_PORT" \
  > /tmp/minio-port-forward.log 2>&1 &

PF_PID=$!

log "[MinIO] Waiting for port-forward"

PORT_FORWARD_READY=false

for i in {1..30}; do
  if ! kill -0 "$PF_PID" 2>/dev/null; then
    echo "ERROR: Port-forward process stopped unexpectedly." >&2
    cat /tmp/minio-port-forward.log >&2
    exit 1
  fi

  if curl -fsS \
    "http://localhost:$LOCAL_PORT/minio/health/live" \
    >/dev/null 2>&1; then
    PORT_FORWARD_READY=true
    break
  fi

  sleep 1
done

if [[ "$PORT_FORWARD_READY" != true ]]; then
  echo "ERROR: Could not connect to MinIO." >&2
  cat /tmp/minio-port-forward.log >&2
  exit 1
fi

log "[MinIO] Configuring MinIO Client"

mc alias set myminio \
  "http://localhost:$LOCAL_PORT" \
  "$ADMIN_USER" \
  "$ADMIN_PASS"

log "[MinIO] Creating products bucket"

mc mb --ignore-existing myminio/products

log "[MinIO] Setting bucket permissions"

mc anonymous set public myminio/products

log "[MinIO] Verifying bucket"

mc ls myminio/products

log "[MinIO] Bucket 'products' is ready and public!"
