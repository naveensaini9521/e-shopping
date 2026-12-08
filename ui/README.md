# 🛒 Shopping Mart - Microservices E-Commerce

A production-grade, cloud-native e-commerce platform built with **Next.js, FastAPI, Istio, Keycloak, Kafka, Redis, and MinIO**.

## 📋 Prerequisites

- Docker
- Kind
- kubectl
- istioctl
- `shopping-mart.local` resolving to your cluster (for local setups, usually `127.0.0.1 shopping-mart.local` in `/etc/hosts`)

## 🚀 Starting the Application

To start the entire environment from scratch, run:

```bash
./scripts/setup.sh
./scripts/setup-local-domain.sh
```

This script will automatically:

1. Create the Kind Kubernetes cluster.
2. Build and load all Docker images (services and UI).
3. Install Istio and configure the Gateway.
4. Deploy all Kubernetes manifests (Deployments, Services, StatefulSets).
5. Create the MinIO bucket (`products`) and make it public.
6. Set up Keycloak (realm, clients, roles, mappers).
7. Start the UI at `http://shopping-mart.local`.

## 🔑 Keycloak Setup

`setup.sh` automatically creates the following resources in the `shopping-mart` realm.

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

Follow these steps only if you need to configure Keycloak by hand, for example if automatic setup fails after recreating the cluster.

1. Open `http://shopping-mart.local/admin/master/console/`.
2. Create a realm named `shopping-mart`.
3. Create the roles `admin`, `retailer`, and `user`.
4. Create the three clients listed above, with **Client authentication** turned ON for each.
5. Enable **Service accounts roles** for `shopping-admin` and `order-service-client`.
6. Assign service account roles:
   - `shopping-admin`: `manage-users`, `view-users`, `view-realm` (from the `realm-management` client)
   - `order-service-client`: `user`
7. Add a **User Realm Role** mapper to `shopping-ui` with the claim name `realm_access.roles`.
8. Copy the client secrets into `k8s/secret.yaml`.

> **Note:** Do not commit real client secrets to version control.

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router) |
| Backend | Python 3.12, FastAPI, SQLAlchemy (async) |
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