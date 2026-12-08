# 🛒 Shopping Mart - Microservices E-Commerce

A production-grade, cloud-native e-commerce platform built with **Next.js, FastAPI, Istio, KrakenD, Keycloak, Kafka, Redis, and MinIO**.

## 📋 Prerequisites

- Docker, running (8 GB RAM or more recommended)
- Kind and kubectl
- `curl`, `jq`, `base64`, and the MinIO Client (`mc`)
- Istio 1.32.0 for your OS and CPU, extracted to `./istio-1.32.0/` (or set `ISTIO_HOME`)
- Application source in `/var/www/shopping-mart` (or set `APP_ROOT`)
- Free host ports 80, 443, 8080, and 9000

## 🚀 Starting the Application

Run these from the repository root:

```bash
# 1. Make sure all scripts are executable
chmod +x scripts/*.sh

# 2. Run the main setup script
./scripts/setup.sh

# 3. Only if the domain was not mapped automatically
./scripts/setup-local-domain.sh
```

`setup.sh` will automatically:

1. Create the Kind cluster, or reuse it.
2. Build and load the service and UI images (AMD64 and ARM64, including Apple Silicon).
3. Load the KrakenD image.
4. Install Istio, configure the ingress gateway, and install the Keycloak operator.
5. Deploy the Kubernetes manifests and the KrakenD API gateway.
6. Create the public MinIO bucket `product-images`.
7. Map `shopping-mart.local` in `/etc/hosts` (may prompt for sudo).
8. Set up Keycloak (realm, clients, roles, mapper) and save the client secrets.
9. Restart the UI, Order Service, and Auth Service.

The domain points to `127.0.0.1` on macOS and Docker Desktop, and to the Kind node IP on native Linux.

## 🔑 Keycloak Setup

`setup.sh` creates the following in the `shopping-mart` realm.

### Clients

| Client | Purpose | Flow |
|---|---|---|
| `shopping-ui` | Frontend login | Standard Flow |
| `shopping-admin` | User registration API | Service Account |
| `order-service-client` | Stock updates | Service Account |

### Roles

- `admin`
- `retailer`
- `user`

### Manual Setup

Follow these steps only if automatic setup fails.

1. Open `http://shopping-mart.local/admin/master/console/`. The login is in the `keycloak-initial-admin` secret in the `shopping-mart` namespace.
2. Create a realm named `shopping-mart`.
3. Create the roles `admin`, `retailer`, and `user`.
4. Create the three clients above. Turn **Client authentication** ON for each.
5. For `shopping-ui`, set the redirect URI to `http://shopping-mart.local/*` and the web origin to `http://shopping-mart.local`.
6. Enable **Service accounts roles** for `shopping-admin` and `order-service-client`.
7. Assign service account roles:
   - `shopping-admin`: `manage-users`, `view-users`, `view-realm` (from `realm-management`)
   - `order-service-client`: `user`
8. Add a **User Realm Role** mapper to `shopping-ui` with the claim name `realm_access.roles`.
9. Copy the client secrets into the `shopping-mart-secret` Kubernetes secret, using these keys:
   - `KEYCLOAK_CLIENT_SECRET` (`shopping-ui`)
   - `KEYCLOAK_ADMIN_CLIENT_SECRET` (`shopping-admin`)
   - `ORDER_SERVICE_CLIENT_SECRET` (`order-service-client`)
10. Restart the services:
    ```bash
    kubectl -n shopping-mart rollout restart deployment/ui deployment/order-service deployment/auth-service
    ```

> **Note:** Do not commit real client secrets to version control.

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router) |
| Backend | Python 3.12, FastAPI, SQLAlchemy (async) |
| API Gateway | KrakenD |
| Service Mesh | Istio |
| Identity | Keycloak |
| Storage | MinIO (S3-compatible) |
| Caching | Redis |
| Events | Kafka |
| Database | PostgreSQL |

## 📖 Access URLs

| Service | URL |
|---|---|
| UI | `http://shopping-mart.local` |
| Keycloak Admin Console | `http://shopping-mart.local/admin/master/console/` |
| MinIO Console | `http://localhost:9001` (requires port-forwarding) |
| Products API | `http://shopping-mart.local/api/products` |

To open the MinIO Console:

```bash
kubectl -n shopping-mart port-forward svc/minio 9001:9001
```