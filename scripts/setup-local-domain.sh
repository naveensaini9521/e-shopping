#!/usr/bin/env bash
# Map shopping-mart.local in /etc/hosts so port 80 reaches the ingress gateway.
# Docker Desktop and macOS use 127.0.0.1; native Linux uses the Kind node IP.
# Override with HOST_IP=<address>. Prompts for sudo if a change is needed.
set -euo pipefail

DOMAIN="${DOMAIN:-shopping-mart.local}"
NODE="${NODE:-shopping-mart-control-plane}"
HOSTS_FILE="${HOSTS_FILE:-/etc/hosts}"

NODE_IP="${HOST_IP:-}"
if [ -z "$NODE_IP" ]; then
  DOCKER_OS="$(docker info --format '{{.OperatingSystem}}')"
  if [ "$(uname -s)" = "Darwin" ] || [[ "$DOCKER_OS" == *"Docker Desktop"* ]]; then
    NODE_IP="127.0.0.1"
  else
    NODE_IP="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' "$NODE" | awk '{print $1}')"
  fi
fi
if [ -z "$NODE_IP" ]; then
  echo "Could not determine the IP of container '$NODE'." >&2
  exit 1
fi

if grep -Eq "^${NODE_IP//./\\.}[[:space:]]+${DOMAIN//./\\.}[[:space:]]*$" "$HOSTS_FILE" &&
   [ "$(grep -Fc "$DOMAIN" "$HOSTS_FILE")" -eq 1 ]; then
  echo "$DOMAIN already points to $NODE_IP."
else
  echo "Pointing $DOMAIN to $NODE_IP in $HOSTS_FILE."
  TMP="$(mktemp)"
  trap 'rm -f "$TMP"' EXIT
  # Drop old entries for this domain, then add the current one.
  awk -v d="$DOMAIN" '{ for (i = 2; i <= NF; i++) if ($i == d) next; print }' \
    "$HOSTS_FILE" > "$TMP"
  echo "$NODE_IP $DOMAIN" >> "$TMP"
  if [ -w "$HOSTS_FILE" ]; then
    cat "$TMP" > "$HOSTS_FILE"
  else
    sudo tee "$HOSTS_FILE" < "$TMP" >/dev/null
  fi
fi

printf 'Shopping Mart: http://%s/\n' "$DOMAIN"
curl -fsS --max-time 10 -o /dev/null -w 'check: HTTP %{http_code}\n' \
  "http://$DOMAIN/"