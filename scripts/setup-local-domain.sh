#!/usr/bin/env bash
# Map shopping-cart.local to the kind node so http://shopping-cart.local/
# reaches the ingress controller on port 80.
#
# Port 80 on 127.0.0.1 is already owned by microk8s/Traefik on this machine,
# so the domain must point at the kind container IP rather than loopback.
set -euo pipefail

DOMAIN="${DOMAIN:-shopping-mart.local}"
NODE="${NODE:-shopping-mart-control-plane}"

NODE_IP="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$NODE")"
if [ -z "$NODE_IP" ]; then
  echo "Could not determine the IP of container '$NODE'." >&2
  exit 1
fi

echo "Pointing $DOMAIN to $NODE_IP in /etc/hosts."
# Writing through a bind-mounted container avoids needing sudo on the host.
# Always rewrite so duplicate or stale entries cannot win DNS resolution.
docker run --rm -v /etc/hosts:/etc/hosts redis:7-alpine sh -c \
  "grep -v ' ${DOMAIN}' /etc/hosts > /tmp/hosts.new || true; \
   echo '${NODE_IP} ${DOMAIN}' >> /tmp/hosts.new; \
   cat /tmp/hosts.new > /etc/hosts"

printf 'Shopping Mart: http://%s/\n' "$DOMAIN"
curl -fsS --max-time 10 -o /dev/null -w 'check: HTTP %{http_code}\n' \
  "http://$DOMAIN/"
