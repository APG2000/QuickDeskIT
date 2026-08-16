# ADR-008 — Docker Compose and Dokploy for Deployment

**Date:** 2026-03-10  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-001, ADR-002, ADR-006, ADR-007, ADR-009

---

## 1. Context

QuickDesk is composed of nine services: PostgreSQL (application), PostgreSQL (Keycloak), Keycloak, MongoDB, RabbitMQ, MinIO, minio-init, the FastAPI API, the React frontend (nginx), and the email worker. These services must be orchestrated in a reproducible way across two environments: local development (on a developer's machine) and production (on a personal VPS).

### System Constraints

- The production environment is a single personal VPS — no Kubernetes cluster is available.
- The deployment tool must support HTTPS certificate management automatically.
- Environment-specific configuration (database credentials, API URLs, VITE_* variables) must be cleanly separated from the code.
- Development and production must use the same service topology but with environment-appropriate settings (hot reload vs. optimised builds, exposed ports vs. Traefik routing).
- The team has no prior experience with Kubernetes or cloud-native deployment tools.

### Functional Requirements

- All services start in the correct order based on health checks.
- Environment variables are injected from `.env` files, never hardcoded.
- The production web container receives `VITE_*` variables at build time (they are baked into the bundle).
- A one-shot initialisation container creates the MinIO bucket on first run.

### Non-functional Requirements

- Reproducible environments: the same `docker compose up` command produces an identical result on any machine.
- Zero-downtime deployments where possible.
- HTTPS for all public-facing services in production.
- Separate `.env` files for development and production — production secrets never committed to Git.

---

## 2. Decision

Use **Docker Compose** for service orchestration in both environments, with **Dokploy** as the deployment management layer in production.

Scope of this decision:
- `deployment/docker-compose.dev.yml` + `deployment/.env.dev` for local development.
- `docker-compose.prod.yml` + `.env` (production, never committed to Git) for production.
- Dokploy is installed on the VPS and manages deployments by cloning the Git repository and running `docker compose`.
- Environment variables for production are configured in the Dokploy dashboard (not in a file on disk).
- Two compose files share the same service topology but differ in: image tags, port exposure, volume mounts (live reload vs. built image), and VITE_* build args.

---

## 3. Alternatives Considered

### 3.1 Alternative A — Kubernetes (k3s or managed)

**Description:** Container orchestration at scale using Kubernetes, either self-hosted (k3s) or managed (GKE, EKS).

**Pros:**
- Industry-standard for container orchestration at scale.
- Self-healing, horizontal pod autoscaling, rolling deployments.
- Rich ecosystem of tooling (Helm, ArgoCD, Prometheus).

**Cons:**
- Significant operational complexity for a single-developer/small-team project.
- k3s on a single VPS provides little benefit over Docker Compose for this scale.
- Managed Kubernetes costs significantly more than a VPS with Docker Compose.
- Steep learning curve incompatible with the project timeline.

**Reason for rejection:** The operational overhead of Kubernetes is disproportionate to the scale of QuickDesk. Docker Compose provides sufficient orchestration for a single-VPS deployment.

---

### 3.2 Alternative B — Manual deployment (systemd services)

**Description:** Run each service as a systemd unit on the VPS, managed individually.

**Pros:**
- No Docker overhead — services run directly on the host.
- Simple to understand for operators familiar with Linux.

**Cons:**
- No isolation between services — a misconfigured service can affect the host or other services.
- Dependency ordering, healthchecks, and restart policies must be implemented manually in systemd unit files.
- Reproducibility is poor — "works on my machine" problems are harder to diagnose.
- No support for multi-service atomic deployments.

**Reason for rejection:** Docker Compose provides service isolation, dependency ordering via healthchecks, and reproducible environments out of the box — all critical for a multi-service system.

---

### 3.3 Chosen — Docker Compose + Dokploy

**Description:** Docker Compose handles service definition and orchestration; Dokploy provides a web UI for deployment management, environment variable injection, and domain/TLS configuration on the VPS.

**Pros:**
- Docker Compose is familiar, declarative, and version-controlled alongside the application.
- Health-check-based `depends_on` ensures services start in the correct order without manual scripting.
- Dokploy installs Traefik automatically and manages TLS certificates via Let's Encrypt — no manual nginx or certbot configuration.
- Dokploy's dashboard provides environment variable management, deployment logs, and service status without SSH access for routine operations.
- Two compose files (`dev` and `prod`) share the same service names and network topology — differences are explicit and reviewable.

**Cons:**
- Dokploy is a relatively young tool — less community documentation than established alternatives.
- `VITE_*` variables are baked at build time — changing them in production requires a full `docker compose build` and redeploy of the web container.
- No rolling deployment by default — a `docker compose up` briefly takes services offline during the image rebuild phase.

**Reason for selection:** Dokploy provides the simplest path from a Git repository to a production deployment with automatic HTTPS, environment variable management, and service monitoring — all without requiring Kubernetes expertise.

---

## 4. Consequences

### Positive
- A new developer can start all services locally with a single command: `docker compose -f deployment/docker-compose.dev.yml --env-file deployment/.env.dev up --build -d`.
- Production deployments are triggered from the Dokploy dashboard: click Deploy → Dokploy pulls from Git, rebuilds images, and restarts services.
- All service credentials are environment variables — the same compose file works with different secrets in development and production.
- HTTPS is automatic in production — Traefik provisions and renews Let's Encrypt certificates for all four domains.

### Negative
- Development and production compose files must be kept in sync manually — divergence is possible if a service is added to one but not the other.
- The `VITE_*` bake-at-build-time constraint means environment changes for the frontend require a full image rebuild, not just a container restart.

### Risks
- If the production `.env` file is accidentally committed to Git, all secrets are exposed — mitigated by `.gitignore` rules.
- Dokploy's dependency on Traefik means that Traefik misconfiguration can take all services offline.

### Mitigation Strategies
- Enforce `.env` in `.gitignore`; add a CI check that fails if any `.env` file (other than `.env.example`) is detected in a commit.
- Use `grep 'CHANGE_ME' .env` before deployment to confirm all placeholder values have been replaced.
- Maintain `.env.dev.example` and `.env.prod.example` in Git as documented templates with no real secrets.
- Pin all Docker image versions (`postgres:16-alpine`, `rabbitmq:3.13-management-alpine`, etc.) to prevent unexpected behaviour on upstream updates.

---

## 5. Technical Impact

- **Modules affected:** `deployment/docker-compose.dev.yml`, `docker-compose.prod.yml`, all `Dockerfile` files, `.env.*.example` templates.
- **APIs affected:** All services accessible via their configured domains in production.
- **Database impact:** Named Docker volumes (`postgres_data`, `mongo_data`, `minio_data`, `rabbitmq_data`, `keycloak_data`) persist data across container restarts.
- **Network impact:** In development, services expose ports directly. In production, only Traefik is exposed (ports 80 and 443); all other services are accessible only within the Docker network.
- **Security impact:** No service credentials in Git; production secrets managed exclusively in Dokploy environment configuration.
- **Deployment impact:** Production startup sequence: postgres_db + keycloak-db → mongo + rabbitmq + minio → keycloak → minio-init → api → web + email-worker. Startup time from cold: approximately 3–4 minutes.

---

## 6. Compliance with Requirements

- **Reproducibility:** Both environments are defined declaratively in version-controlled compose files.
- **Secret management:** All credentials are environment variables; no hardcoded values in code or compose files.
- **HTTPS:** Traefik (ADR-009) provisions TLS certificates automatically for all four public domains.
- **Dependency ordering:** Health-check-based `depends_on` ensures services start and become healthy before dependents.

---
## 7. References

- **Related ADRs:** ADR-002 (Keycloak), ADR-006 (MinIO), ADR-007 (React), ADR-009 (Traefik)
- **Design documents:** QuickDesk Deployment Guide (QUIC-64-Deployment-Guide-Complete.docx)
- **External references:** [Dokploy documentation](https://dokploy.com/docs), [Docker Compose reference](https://docs.docker.com/compose/)
