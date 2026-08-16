# ADR-009 — Traefik as Reverse Proxy and TLS Terminator

**Date:** 2026-03-10  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-006, ADR-007, ADR-008

---

## 1. Context

QuickDesk exposes four public-facing services in production, each on a dedicated subdomain:

| Domain | Service | Internal port |
|---|---|---|
| `quickdesk.online` | React frontend (nginx) | 80 |
| `api.quickdesk.online` | FastAPI | 80 |
| `auth.quickdesk.online` | Keycloak | 8080 |
| `storage.quickdesk.online` | MinIO (S3) | 9000 |

Each service needs HTTPS with a valid certificate. A reverse proxy is required to receive all inbound traffic on ports 80 and 443, terminate TLS, and route requests to the correct Docker container based on the `Host` header.

### System Constraints

- The deployment tool is Dokploy (ADR-008), which installs Traefik automatically — the reverse proxy is not an independent choice from the deployment tool.
- Separate subdomains per service eliminate the need for path-based routing at the proxy level — the API does not need to be available at `quickdesk.online/api/`.
- MinIO presigned URLs must be `https://` scheme — the proxy must terminate TLS and the MinIO container communicates with the API over plain HTTP within the Docker network.
- TLS certificates must be provisioned and renewed automatically without manual intervention.

### Functional Requirements

- Route `quickdesk.online` → `web:80`.
- Route `api.quickdesk.online` → `api:80`.
- Route `auth.quickdesk.online` → `keycloak:8080`.
- Route `storage.quickdesk.online` → `minio:9000`.
- Provision and auto-renew TLS certificates via Let's Encrypt.
- Redirect all HTTP traffic to HTTPS.

### Non-functional Requirements

- Zero-configuration TLS — no manual certificate management.
- New services can be exposed by adding a DNS record and Traefik configuration — no restart of the proxy required (dynamic configuration).
- The proxy must not be a bottleneck for file uploads/downloads (pass-through to MinIO).

---

## 2. Decision

Use **Traefik** (installed automatically by Dokploy) as the reverse proxy and TLS terminator for all public-facing QuickDesk services in production.

Scope of this decision:
- Traefik is the single entry point for all inbound HTTPS traffic on the VPS.
- Each service is registered in Dokploy with its domain and internal port — Traefik routing rules are configured via the Dokploy dashboard, not manually in Traefik configuration files.
- TLS certificates for all four domains are provisioned automatically by Traefik via the ACME (Let's Encrypt) protocol.
- HTTP → HTTPS redirect is enforced globally by Traefik.
- The nginx container in the `web` service has a simplified configuration: it serves static files only and has no `/api/` proxy block — cross-domain routing is handled entirely by Traefik and browser-level fetch calls to `api.quickdesk.online`.

---

## 3. Alternatives Considered

### 3.1 Alternative A — nginx as reverse proxy

**Description:** Use a dedicated nginx container as the reverse proxy, with manually configured server blocks and certbot for TLS.

**Pros:**
- Extremely well-documented — nginx reverse proxy patterns are ubiquitous.
- Fine-grained control over every routing rule.

**Cons:**
- TLS certificate provisioning and renewal require certbot — a separate cron job or container must be managed.
- Adding a new service requires editing the nginx configuration file and reloading nginx — no dynamic configuration without downtime risk.
- Dokploy installs Traefik automatically — using nginx instead would require disabling Traefik and configuring nginx manually, increasing setup complexity.

**Reason for rejection:** Traefik is installed automatically by Dokploy and provides automatic TLS renewal without manual certbot management. Using nginx instead would require additional configuration effort with no functional advantage.

---

### 3.2 Alternative B — Caddy

**Description:** A modern web server with automatic HTTPS via ACME built in.

**Pros:**
- Automatic HTTPS without additional tooling.
- Simple Caddyfile syntax.
- Dynamic configuration via the Caddy Admin API.

**Cons:**
- Not installed by Dokploy — would require manual installation alongside Dokploy, creating a conflict with Traefik.
- Less Docker-native than Traefik — Caddy does not natively read Docker labels for service discovery.

**Reason for rejection:** Caddy is not integrated with Dokploy. Installing it alongside Dokploy's Traefik would create routing conflicts on ports 80 and 443.

---

### 3.3 Chosen — Traefik (via Dokploy)

**Description:** A cloud-native reverse proxy with automatic TLS, Docker service discovery, and dynamic configuration.

**Pros:**
- Installed and managed by Dokploy — no manual configuration of the proxy itself.
- Automatic TLS certificate provisioning and renewal via Let's Encrypt ACME challenge.
- Docker-native: Dokploy configures routing rules per service via the Traefik dashboard API — no proxy restart required to add new routes.
- HTTP/2 support by default — improves performance for the React SPA (multiplexed asset loading).
- The subdomain-per-service model eliminates path-based routing complexity at the proxy level.

**Cons:**
- Traefik configuration is managed by Dokploy — direct Traefik configuration files are less accessible for debugging.
- SSE (Server-Sent Events, planned for QUIC-55) requires no special Traefik configuration (SSE is standard HTTP), but WebSockets would require explicit configuration.
- Sticky sessions would be required if WebSockets (QUIC-55) are implemented with multiple API workers.

**Reason for selection:** Traefik is the default and only supported reverse proxy in Dokploy. It satisfies all routing and TLS requirements with zero additional configuration effort.

---

## 4. Consequences

### Positive
- TLS certificates for all four domains are provisioned and renewed automatically — no manual intervention required.
- The nginx configuration inside the `web` container is significantly simpler: it only serves static files (`try_files` SPA fallback) with no proxy blocks. Cross-origin API calls go directly from the browser to `api.quickdesk.online`.
- Adding a new public service (e.g., a monitoring dashboard) requires only a DNS record and a Dokploy service configuration — Traefik picks it up without a restart.
- HTTP → HTTPS redirect is enforced globally — no per-service redirect configuration needed.

### Negative
- The split between internal (HTTP) and external (HTTPS) for MinIO is a direct consequence of Traefik terminating TLS externally: the MinIO container communicates with the API over plain HTTP within Docker, but the browser accesses MinIO presigned URLs over HTTPS via Traefik. This requires two MinIO clients in `minioService.py` with separate TLS flags (`MINIO_SECURE=false`, `MINIO_EXTERNAL_SECURE=true`).
- DNS records for all four subdomains must be created and propagated before Traefik can provision TLS certificates — Let's Encrypt fails if the domain does not resolve to the VPS IP.

### Risks
- If the Traefik container restarts unexpectedly, all four public domains become inaccessible simultaneously.
- Let's Encrypt rate limits (5 failed certificate requests per domain per hour) can block TLS provisioning if DNS is not correctly configured before the first deploy.

### Mitigation Strategies
- Configure Traefik with `restart: unless-stopped` in its Docker Compose service definition (managed by Dokploy).
- Verify DNS propagation for all four subdomains before triggering the first production deployment (`nslookup quickdesk.online`).
- Use Let's Encrypt staging endpoint during initial setup to avoid rate limits, then switch to production once routing is confirmed.

---

## 5. Technical Impact

- **Modules affected:** `docker-compose.prod.yml` (no `ports:` on services other than Traefik), `web/nginx.prod.conf` (simplified — no `/api/` proxy), `api/src/services/minioService.py` (two clients with separate TLS flags).
- **APIs affected:** All public-facing endpoints are accessed via their respective subdomains through Traefik.
- **Database impact:** None.
- **Network impact:** Traefik listens on ports 80 and 443 on the VPS. All other containers expose internal ports only within the Docker network. MinIO exposes port 9000 externally via Traefik at `storage.quickdesk.online`.
- **Security impact:** TLS termination at Traefik — internal Docker network traffic is plain HTTP. HSTS can be configured at the Traefik middleware level for additional browser security.
- **Deployment impact:** DNS records must exist and propagate before the first deployment. Traefik is managed entirely by Dokploy.

---

## 6. Compliance with Requirements

- **HTTPS:** All four domains served over TLS with automatically renewed Let's Encrypt certificates.
- **Routing:** Each service isolated on its own subdomain — no path-based routing conflicts.
- **Simplicity:** nginx inside the web container is reduced to a pure static file server — simpler to maintain and reason about.
- **Extensibility:** New services can be exposed by adding a DNS record and a Dokploy service entry — no proxy configuration editing required.

---


## 7. References

- **Related ADRs:** ADR-006 (MinIO), ADR-007 (React), ADR-008 (Deployment)
- **Design documents:** QuickDesk Deployment Guide (QUIC-64)
- **External references:** [Traefik documentation](https://doc.traefik.io/traefik/), [Dokploy documentation](https://dokploy.com/docs), [Let's Encrypt](https://letsencrypt.org)
