# ADR-011 — centralized Logging with Loki, Promtail, and Grafana

**Date:** 2026-03-29  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-001, ADR-005, ADR-008, ADR-009

---

## 1. Context

As QuickDesk moved toward production deployment (ADR-008), the absence of centralized log collection became a practical problem. Logs from the FastAPI API, the email worker, and the infrastructure containers were only accessible by running `docker logs <container>` directly on the VPS — requiring SSH access, providing no historical data beyond the container's in-memory buffer, and making cross-service correlation impossible.

Specific pain points that motivated this decision:

- A `request.error` in the API and its corresponding RabbitMQ event in the email worker appear in separate containers. Correlating them required opening two terminal sessions and manually matching timestamps.
- Log data was lost on container restart — any incident that caused a crash took its evidence with it.
- No visibility into error rates, latency trends, or health-check noise — operational decisions were made without data.
- The only way to search logs was `grep` over a local terminal session — not viable for a production system or for team members without SSH access.

### System Constraints

- The production environment is a single VPS managed via Dokploy (ADR-008). No external logging SaaS is available or desired — all log data must remain on-premise.
- The team has already adopted Docker Compose for orchestration. Any logging solution must integrate natively with Docker container log streams without requiring application changes to how logs are written.
- The API (`quickdesk-api`) and email worker (`quickdesk-email-worker`) already emit structured logs in two formats: `JSONFormatter` in production (`ENVIRONMENT=production`) and `DevFormatter` (coloured text) in development (`ENVIRONMENT=development`). The logging solution must handle both formats without requiring changes to the application logging code.
- Log retention in development is low-priority (3 days is sufficient). Production requires 30 days to support incident post-mortems.
- The Grafana dashboard must be accessible at `logs.quickdesk.online` and protected behind Traefik (ADR-009) with TLS.

### Functional Requirements

- Collect logs from all containers in the QuickDesk stack automatically, without per-service configuration.
- Attach structured metadata to each log line: service name, container name, log level, environment.
- Support full-text search and label-based filtering from a web UI accessible to the team without SSH.
- Retain logs across container restarts and redeployments.
- Display error rates, log volume trends, and latency metrics in a persistent dashboard.
- Support tracing a single HTTP request end-to-end using a `correlation_id` present in all log lines for that request.

### Non-functional Requirements

- The logging stack must not impact application performance — log collection is asynchronous and out of the critical path.
- The solution must be self-contained: no external API calls, no cloud dependencies, no per-gigabyte billing.
- Log collection configuration must be version-controlled alongside the rest of the infrastructure.
- The stack must start automatically with the rest of the services via `docker compose up`.

---

## 2. Decision

Adopt **Grafana Loki** as the log storage backend, **Promtail** as the log collector, and **Grafana** as the query and visualisation frontend. Deploy all three as additional services within the existing Docker Compose stacks (`docker-compose.dev.yml` and `docker-compose.prod.yml`).

Scope of this decision:

- **Promtail** runs as a sidecar container with access to `/var/run/docker.sock` and `/var/lib/docker/containers`. It uses `docker_sd_configs` to automatically discover all containers in the stack and attach Docker Compose metadata (service name, project name, container name) as Loki labels. A `pipeline_stages` block strips ANSI escape codes emitted by `DevFormatter`, attempts JSON parsing for structured field extraction, and falls back to a regex stage to extract `level` from plain-text development logs.
- **Loki** stores log streams indexed by label set. In development, retention is 72 hours and storage is filesystem-backed. In production, retention is 30 days with query result caching enabled (`embedded_cache`, 100 MB).
- **Grafana** is provisioned automatically via the `provisioning/` directory mounted as a read-only volume. The Loki datasource and both dashboards (development and production) are provisioned from version-controlled YAML and JSON files — no manual UI configuration is required after `docker compose up`.
- Two dashboards are maintained: `quickdesk-dev.json` (focused on live log tailing, request lifecycle tracing, and free-text search) and `quickdesk-prod.json` (adds latency percentiles, HTTP error rate trends, slowest paths table, and email worker throughput metrics derived from structured JSON fields).
- In production, Grafana is exposed at `logs.quickdesk.online` via Traefik with TLS (ADR-009). In development, Grafana is accessible at `localhost:3000`.
- Health-check noise (`/health` and `/api/health` paths) is dropped by a Promtail `drop` stage in production only, keeping Loki storage clean without modifying application code.

---

## 3. Alternatives Considered

### 3.1 Alternative A — ELK Stack (Elasticsearch, Logstash, Kibana)

**Description:** The industry-standard log aggregation stack. Logstash or Filebeat collects logs, Elasticsearch indexes and stores them, and Kibana provides the query UI.

**Pros:**
- Mature ecosystem with extensive documentation and community support.
- Full-text search via Elasticsearch's inverted index is extremely powerful.
- Kibana provides rich visualisation and dashboard capabilities.

**Cons:**
- Elasticsearch is memory-intensive — a minimal single-node instance requires at least 2 GB of JVM heap, which consumes a disproportionate share of the VPS resources.
- The ELK stack is operationally complex: index lifecycle management, shard configuration, and mapping must be maintained.
- Licence changes to Elasticsearch (BSL) introduced uncertainty around future open-source availability.
- Total resource cost on a single VPS with an existing 11-service stack makes it impractical.

**Reason for rejection:** Resource consumption and operational complexity are incompatible with a single-VPS deployment. Loki's label-based indexing is significantly lighter because it does not index log content — only metadata labels — making it the appropriate choice for this scale.

---

### 3.2 Alternative B — Cloud logging SaaS (Datadog, Papertrail, Logtail)

**Description:** Ship logs to a managed cloud logging service via a lightweight agent or direct Docker log driver integration.

**Pros:**
- Zero operational overhead — no storage, retention, or scaling to manage.
- Rich query interfaces, anomaly detection, and alerting built in.
- Accessible from anywhere without VPN or SSH.

**Cons:**
- Cost scales with log volume — at sustained production traffic, monthly costs become significant.
- Log data leaves the infrastructure boundary — a compliance concern for an ITSM system that may handle sensitive organisational data.
- Introduces an external dependency: a network outage or SaaS incident breaks log visibility.
- Vendor lock-in: switching providers requires reconfiguring all log pipelines.

**Reason for rejection:** Data sovereignty and cost predictability are requirements for QuickDesk. All operational data, including logs, must remain on-premise. A self-hosted solution with zero per-volume cost is preferable.

---

### 3.3 Alternative C — Fluent Bit + Loki (without Promtail)

**Description:** Replace Promtail with Fluent Bit as the log collector, using Fluent Bit's Loki output plugin to forward logs.

**Pros:**
- Fluent Bit has a smaller memory footprint than Promtail.
- More flexible input/output routing for complex multi-destination pipelines.

**Cons:**
- The Grafana ecosystem (Loki + Promtail) is designed to work together — `docker_sd_configs` in Promtail provides automatic Docker container discovery with Compose label extraction out of the box, which Fluent Bit requires additional configuration to replicate.
- Fluent Bit's Loki plugin has historically lagged behind Loki's API changes.
- Less documentation available for Fluent Bit + Loki compared to the canonical Promtail + Loki combination.

**Reason for rejection:** The operational simplicity of the Promtail + Loki integration — particularly automatic Docker service discovery via `docker_sd_configs` — outweighs the marginal resource saving of Fluent Bit for this deployment scale.

---

### 3.4 Chosen — Loki + Promtail + Grafana

**Description:** The canonical Grafana observability stack for log aggregation. Promtail collects and labels logs; Loki stores and indexes them by label; Grafana queries and visualises them.

**Pros:**
- Native Docker integration via `docker_sd_configs` — Promtail automatically discovers all containers and attaches Compose metadata as labels without per-service configuration.
- Loki's label-based indexing is lightweight: only metadata is indexed, not log content. Log lines are stored compressed and searched with LogQL at query time.
- Full pipeline control in Promtail: ANSI stripping, JSON parsing, regex fallback, and health-check noise suppression are all handled at collection time without touching application code.
- Grafana's provisioning system allows datasources and dashboards to be version-controlled and deployed automatically — no manual UI steps required after `docker compose up`.
- The `correlation_id` derived field in the Loki datasource configuration enables one-click cross-request tracing directly from any log line.
- All three components are open-source under the AGPLv3/Apache 2.0 licences with no BSL restrictions.
- Resource requirements are compatible with the existing VPS: Loki + Promtail + Grafana together consume approximately 200–400 MB of RAM at idle.

**Cons:**
- Loki does not support full-text inverted indexing — searching for a string within log content requires a log stream selector and a `|=` filter, which can be slower than Elasticsearch for ad-hoc searches across very large datasets.
- Promtail pipeline configuration (ANSI stripping, dual-format parsing) adds complexity that would be unnecessary if the application emitted only JSON in all environments.
- Grafana dashboards for Loki-based metrics (log-derived rates, latencies) are less ergonomic than purpose-built metrics systems (e.g. Prometheus + Grafana) — log-derived metrics are a workaround for the absence of a metrics exporter.

**Reason for selection:** Loki + Promtail + Grafana provides the best balance of operational simplicity, resource efficiency, and feature completeness for a single-VPS deployment. The native Docker integration, automatic Compose label extraction, and version-controlled provisioning align directly with the existing infrastructure approach established in ADR-008.

---

## 4. Consequences

### Positive

- All container logs are centralized and searchable from `localhost:3000` (development) or `logs.quickdesk.online` (production) without SSH access.
- Log data persists across container restarts and redeployments — incidents no longer destroy their own evidence.
- The `correlation_id` field emitted by `RequestLoggingMiddleware` enables end-to-end request tracing: a single click on a log line opens a filtered view of all log lines sharing that request's correlation ID.
- Error rates, log volume, and HTTP latency trends are visible in a persistent Grafana dashboard — operational decisions are now data-driven.
- Health-check noise (`/health` path) is suppressed in production before it reaches Loki storage, keeping retention quotas available for meaningful log data.
- Both dashboards are provisioned from version-controlled JSON files — the full observability configuration is reproducible from a fresh `docker compose up`.
- The dual-format Promtail pipeline (JSON parse + regex fallback) allows developers to retain the human-readable `DevFormatter` locally while the production pipeline extracts structured fields for label-based filtering.

### Negative

- Three additional containers (`quickdesk-loki`, `quickdesk-promtail`, `quickdesk-grafana`) increase the total service count and add resource consumption on the VPS.
- The development `DevFormatter` produces logs that Promtail can extract `level` from via regex, but structured fields (`correlation_id`, `duration_ms`, `status_code`) are only available as Loki labels and query filters in production, where `JSONFormatter` is active. Latency and HTTP error rate dashboard panels are therefore inoperative in development.
- Loki's filesystem storage backend does not replicate data — a disk failure on the VPS results in permanent log loss. This is acceptable for a single-VPS deployment but would need to change if the infrastructure scales.

### Risks

- If `container_name` is not explicitly set for application services in Docker Compose, Promtail's container name filter must use pattern matching against Docker's generated names (`<project>-<service>-<n>`), which can break if the Compose project name changes.
- The Loki compactor's `retention_delete_worker_count: 150` is set for production; misconfiguration of retention settings could cause unbounded disk growth.
- Grafana's provisioned dashboards have `allowUiUpdates: true` — UI changes are permitted but are not persisted to disk and will be overwritten on the next container restart.

### Mitigation Strategies

- Add explicit `container_name` values for `api` and `email-worker` in both compose files, making Promtail's container discovery independent of the Compose project name.
- Monitor Loki storage usage via `df -h /var/lib/docker/volumes/development_loki_data` periodically; set a filesystem alert if disk usage on the Loki volume exceeds 80%.
- Document that Grafana dashboard modifications must be exported as JSON and committed to `observability/*/grafana/provisioning/dashboards/json/` to be persisted — UI-only changes are ephemeral.
- Pin Loki, Promtail, and Grafana image versions in both compose files (`grafana/loki:2.9.4`, `grafana/promtail:2.9.4`, `grafana/grafana:10.4.2` in development; `grafana/loki:3.0.0`, `grafana/promtail:3.0.0`, `grafana/grafana:11.0.0` in production) to prevent unexpected behaviour on upstream updates.

---

## 5. Technical Impact

- **New services:** `loki`, `promtail`, `grafana` added to `docker-compose.dev.yml` and `docker-compose.prod.yml`.
- **New configuration files:**
  - `observability/development/loki-config.yml` — Loki storage, schema, retention (72h), and ingestion limits for development.
  - `observability/production/loki-config.yml` — Loki storage, schema, retention (30 days), query cache, and compactor for production.
  - `observability/development/promtail-config.yml` — Docker SD, ANSI stripping, dual-format pipeline (JSON + regex fallback), label promotion.
  - `observability/production/promtail-config.yml` — Docker SD filtered by `com.docker.compose.project=quickdesk-prod`, JSON-only pipeline, health-check drop stage.
  - `observability/*/grafana/provisioning/datasources/loki.yml` — Loki datasource with `correlation_id` derived field for one-click request tracing.
  - `observability/*/grafana/provisioning/dashboards/dashboards.yml` — Dashboard provider pointing to `./json/` subdirectory.
  - `observability/development/grafana/provisioning/dashboards/json/quickdesk-dev.json` — Development dashboard: log volume, live API and worker logs, error panel, request lifecycle panel, free-text search.
  - `observability/production/grafana/provisioning/dashboards/json/quickdesk-prod.json` — Production dashboard: log volume, HTTP error rates (4xx/5xx), latency avg and p95, slowest paths table, live logs, error panel, slow requests panel, email worker throughput and error rate.
- **Modules affected:** `api/src/core/logging_config.py` (unchanged — `JSONFormatter` and `DevFormatter` already in place), `api/src/middleware/request_logging.py` (unchanged — `correlation_id` already emitted), `notification_worker/email_worker/logging_config.py` (unchanged).
- **APIs affected:** None — log collection is entirely out-of-band from the application API.
- **Database impact:** None.
- **Network impact:** Promtail pushes to Loki on port 3100 (internal Docker network only). Grafana queries Loki on port 3100 (internal). In production, Grafana is exposed externally via Traefik on `logs.quickdesk.online:443`.
- **Security impact:** Grafana anonymous access is disabled in both environments. In production, `GF_USERS_ALLOW_SIGN_UP=false` prevents self-registration. Loki port 3100 is not exposed outside the Docker network. Promtail requires read-only access to `/var/run/docker.sock` and `/var/lib/docker/containers` — these are host mounts and carry privilege implications; the risk is accepted given the single-VPS, single-operator deployment model.
- **Deployment impact:** Three additional containers increase cold-start time by approximately 20–30 seconds. Loki and Promtail have no `depends_on` dependencies on application services and start in parallel. Grafana depends on Loki being healthy before starting.

---

## 6. Compliance with Requirements

- **centralized collection:** Satisfied — Promtail `docker_sd_configs` collects from all containers automatically; no per-service agent configuration required.
- **Structured metadata:** Satisfied — `service`, `container`, `project`, and `level` labels are attached to every log stream; `correlation_id` is available as a structured field in production.
- **Full-text search and label filtering:** Satisfied — LogQL supports both label selectors (`{service="api", level="ERROR"}`) and line filters (`|= "ticket_id"`); the Grafana Explore view exposes both.
- **Log persistence across restarts:** Satisfied — Loki data stored in named Docker volumes (`loki_data`) that survive container lifecycle events.
- **Dashboard:** Satisfied — two environment-specific dashboards provisioned automatically from version-controlled JSON files.
- **Request tracing:** Satisfied — `correlation_id` derived field in the Loki datasource enables one-click filtering by request ID from any log line in Grafana.
- **No application changes required:** Satisfied — `JSONFormatter` and `DevFormatter` were already in place; the Promtail pipeline adapts to both formats without modifying application code.

---

## 7. References

- **Related ADRs:** ADR-001 (FastAPI — application emitting logs), ADR-005 (RabbitMQ — email worker log source), ADR-008 (Docker Compose — deployment model), ADR-009 (Traefik — Grafana TLS termination)
- **Design documents:** QUIC-57 implementation files (`observability/`, `api/src/core/logging_config.py`, `api/src/middleware/request_logging.py`, `notification_worker/email_worker/logging_config.py`)
- **External references:** [Grafana Loki documentation](https://grafana.com/docs/loki/latest/), [Promtail documentation](https://grafana.com/docs/loki/latest/send-data/promtail/), [LogQL reference](https://grafana.com/docs/loki/latest/query/)