# Shopping Mart on Kubernetes (kind)

Local Kubernetes deployment for the `e-commerce` application: Next.js UI,
auth/cart/order/payment/store APIs, PostgreSQL, Redis and Kafka.

## Prerequisites

- Docker, `kind`, `kubectl` (`kubectl kustomize` is used for validation)
- Application source at `/var/www/e-commerce` (override with `APP_ROOT`).
  A copy of the UI is also vendored in `ui/` for reference; set
  `UI_ROOT=$PWD/ui` to build from it instead.

## Deploy

```bash
cd /var/www/shopping-mart
./scripts/build-images.sh
./scripts/setup.sh --skip-build
```

`build-images.sh` builds the Python base image, five API images and the UI image
from a staged copy of `/var/www/e-commerce` (no `node_modules`, `.next`, `venv`,
`.git` or `.env` files). `setup.sh` creates
the kind cluster if needed,
preloads third-party images, installs ingress-nginx, applies everything in
`k8s/`, and waits for all workloads to become ready.

Credentials are development placeholders defined in `k8s/secret.yaml` (`admin`
/ `admin`). Do not use them outside this local environment.

`postgres-backup-pvc` stays `Pending` until the backup CronJob first runs: the
kind `standard` StorageClass uses `WaitForFirstConsumer`.

## Istio service mesh

Istio 1.32.0 is bundled at `istio-1.32.0/` (istioctl + release metadata).

```bash
./scripts/setup-istio.sh
```

This installs the Istio control plane (`istiod` + ingress gateway, default
profile), enables sidecar injection for the `shopping-mart` namespace, and
restarts the six application deployments so each pod runs an Envoy sidecar.
PostgreSQL, Redis and Kafka are excluded via `sidecar.istio.io/inject: "false"`
pod labels in their StatefulSets.

Mesh policy lives in `k8s/istio/mesh.yaml`:

- `PeerAuthentication` in PERMISSIVE mode (keeps the non-mesh data stores
  reachable while sidecar-to-sidecar traffic is upgraded to mTLS).
- `DestinationRule`s with least-request load balancing, connection pools and
  outlier detection for each API.
- A `VirtualService` for the store service with timeouts and retries.
- A `Sidecar` egress policy limiting workloads to this namespace and
  `istio-system`.

`k8s/istio/gateway.yaml` binds the Istio ingress gateway on port 80 with a
wildcard host and routes `/realms`, `/resources`, `/admin` (Keycloak), all
`/api/...` paths, and the UI catch-all. The gateway pod owns the kind host port
80, so both `http://shopping-cart.local/` and the `port-forward.sh` URL are
served by the mesh. Keycloak JWT enforcement in `auth-policy.yaml` is
intentionally disabled: the UI authenticates through `auth-service`, not
Keycloak tokens. The setup script also removes stale gateway/VirtualService
objects from earlier experiments.

Check mesh health with:

```bash
istio-1.32.0/bin/istioctl proxy-status
```

## Access

This machine already has microk8s/Traefik bound to host port 80 on loopback, so
requests to `http://localhost/` reach the wrong controller. The kind ingress
(Istio gateway, or nginx before Istio is installed) is healthy; expose it on a
free local port with:

```bash
./scripts/port-forward.sh          # http://localhost:8080
```

Keep the script running while you use the app. Useful checks:

```bash
curl http://localhost:8080/
curl http://localhost:8080/api/auth/health
curl http://localhost:8080/api/store/products
```

### Local domain (no port)

To use `http://shopping-cart.local/` instead, run:

```bash
./scripts/setup-local-domain.sh
```

This maps `shopping-cart.local` to the kind node's Docker IP in `/etc/hosts`
(writing through a bind-mounted container, so no sudo prompt) and verifies the
URL. Re-run it after recreating the cluster, since the node IP can change.

The UI is built with same-origin API paths (`/api/...`), so it works on any
hostname or port once the ingress is reachable.

The service routes keep their upstream `/api/...` prefixes. Note that only the
auth service defines `/api/auth/health`; the other services expose `/health`
at their root (directly inside the cluster).

## Included resources

- `infrastructure/kind/kind-config.yaml` — 3-node kind cluster with 80/443
  host mappings. `kind-config-single.yaml` is an automatic fallback for
  environments where worker nodes cannot join.
- `infrastructure/ingress-nginx/kind-deploy.yaml` — pinned ingress-nginx
  manifest with images preloaded into kind.
- `k8s/statefulsets/` — PostgreSQL, Redis and Kafka (KRaft).
- `k8s/deployments/` — the five APIs and the UI.
- `k8s/cronjobs/` — PostgreSQL backups and Kafka topic checks.
- `k8s/ingress.yaml`, `k8s/configmap.yaml`, `k8s/secret.yaml`.
- `k8s/istio/` — gateway routes, traffic rules, sidecar egress and the
  optional Keycloak JWT policy; `scripts/setup-istio.sh` installs and applies
  them.
# e-shopping
