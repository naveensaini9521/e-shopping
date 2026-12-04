#!/usr/bin/env bash
# Expose the active kind ingress on a local port.
#
# On this machine host port 80 is already intercepted by microk8s/Traefik, so
# the kind ingress cannot be reached through http://localhost/. This script
# uses kubectl port-forward instead; leave it running while you browse.
set -euo pipefail

LOCAL_PORT="${LOCAL_PORT:-8080}"

# Istio owns host port 80 once ./scripts/setup-istio.sh has been run. Keep the
# nginx fallback for a fresh cluster where Istio has not been installed yet.
if kubectl -n istio-system get svc istio-ingressgateway >/dev/null 2>&1; then
  NAMESPACE=istio-system
  SERVICE=istio-ingressgateway
else
  NAMESPACE=ingress-nginx
  SERVICE=ingress-nginx-controller
fi

echo "Shopping Mart: http://localhost:$LOCAL_PORT"
echo "Press Ctrl-C to stop."
exec kubectl -n "$NAMESPACE" port-forward "svc/$SERVICE" "$LOCAL_PORT:80"
