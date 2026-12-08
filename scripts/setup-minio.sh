#!/usr/bin/env bash
# Configure MinIO: Creates the 'product-images' bucket and makes it public.

set -euo pipefail

NAMESPACE="${NAMESPACE:-shopping-mart}"
MINIO_SVC="minio"
ADMIN_USER="${MINIO_ROOT_USER:-admin}"
ADMIN_PASS="${MINIO_ROOT_PASSWORD:-admin123}"

log() {
  echo
  echo "=========================================="
  echo " $1"
  echo "=========================================="
}

log "[MinIO] Waiting for MinIO to be ready"

kubectl -n "$NAMESPACE" wait \
  --for=condition=available \
  deployment/minio \
  --timeout=180s

log "[MinIO] Configuring MinIO Client inside the Pod"

# Get the first minio pod name
POD=$(kubectl -n "$NAMESPACE" get pods -l app=minio -o jsonpath='{.items[0].metadata.name}')

# Setup alias inside the pod
kubectl -n "$NAMESPACE" exec -it "$POD" -- \
  mc alias set myminio http://localhost:9000 "$ADMIN_USER" "$ADMIN_PASS"

log "[MinIO] Creating product-images bucket"

kubectl -n "$NAMESPACE" exec -it "$POD" -- \
  mc mb --ignore-existing myminio/product-images

log "[MinIO] Setting bucket permissions"

# We use 'download' for public read-only access (MinIO 2023+ standard)
kubectl -n "$NAMESPACE" exec -it "$POD" -- \
  mc anonymous set download myminio/product-images

log "[MinIO] Verifying bucket"

kubectl -n "$NAMESPACE" exec -it "$POD" -- \
  mc ls myminio/product-images

log "[MinIO] Bucket 'product-images' is ready and public!"