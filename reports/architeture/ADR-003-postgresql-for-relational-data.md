# ADR-003 — PostgreSQL as the Relational Database

**Date:** 2026-02-28  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-001, ADR-004

---

## 1. Context

QuickDesk requires a persistent store for its core relational data: organisations, users (local records linked to Keycloak identities), tickets, ticket assignments, ticket history, categories, services, and worker specialisations. This data is highly structured, has strong consistency requirements, and involves multiple foreign-key relationships that benefit from referential integrity enforcement.

### System Constraints

- The ORM layer is SQLModel (built on SQLAlchemy), which is Python-native and tightly integrated with FastAPI and Pydantic.
- The schema evolves over time — migrations must be manageable (Alembic, QUIC-78).
- Concurrent writes from multiple Uvicorn workers must be safe — the database must support ACID transactions.
- The database must run as a Docker container in the same Compose stack as the application.

### Functional Requirements

- Store and query tickets by status, assignee, organisation, category, and service.
- Maintain an audit trail of ticket changes (history table with foreign keys to tickets and users).
- Support relational queries joining tickets with categories, services, and organisations.
- Enforce referential integrity (e.g., a ticket cannot reference a category that does not exist).

### Non-functional Requirements

- ACID compliance for write operations.
- Query performance adequate for the expected load (tens to hundreds of concurrent users).
- Schema versioning and migration support.
- Self-hostable as a Docker container.

---

## 2. Decision

Adopt **PostgreSQL 16** as the primary relational database for all structured application data in QuickDesk.

Scope of this decision:
- All relational entities (tickets, organisations, users, categories, services, assignments, history, worker profiles, specialisations) are stored in PostgreSQL.
- SQLModel is used as the ORM/schema definition layer; raw SQL is avoided.
- Alembic manages schema migrations (QUIC-78).
- A separate PostgreSQL instance is used exclusively by Keycloak (`keycloak-db`) — application data and identity data are never co-located in the same database.

---

## 3. Alternatives Considered

### 3.1 Alternative A — SQLite

**Description:** A file-based relational database embedded in the application process.

**Pros:**
- Zero configuration — no separate service to deploy.
- Suitable for development and testing.

**Cons:**
- No concurrent write support — multiple Uvicorn workers would contend on the same file lock.
- No network access — cannot be used as a shared service across containers.
- Not suitable for production workloads with concurrent users.

**Reason for rejection:** Multiple Uvicorn workers and the expectation of concurrent users make SQLite unsafe for production. It remains acceptable for local test runs only.

---

### 3.2 Alternative B — MySQL / MariaDB

**Description:** Widely used relational database with broad ecosystem support.

**Pros:**
- Mature and well-documented.
- Wide hosting support.

**Cons:**
- Less advanced support for JSON columns, array types, and window functions compared to PostgreSQL.
- SQLModel and SQLAlchemy have better-tested integration patterns with PostgreSQL (e.g., `asyncpg` driver).
- No meaningful advantage over PostgreSQL for this use case.

**Reason for rejection:** PostgreSQL offers a superset of MySQL's capabilities relevant to this project (better JSON support, richer indexing, `RETURNING` clause) with equal or better SQLAlchemy/SQLModel support.

---

### 3.3 Chosen — PostgreSQL 16

**Description:** A fully featured open-source relational database with ACID compliance, rich type system, and mature ecosystem.

**Pros:**
- ACID transactions with strong consistency guarantees.
- Rich type system (UUID, JSONB, arrays, enums) aligns naturally with the data model.
- `asyncpg` async driver enables non-blocking database access from async FastAPI endpoints.
- Version-pinned Docker image (`postgres:16-alpine`) ensures reproducible environments.
- Native support for `RETURNING` clause simplifies insert-and-fetch patterns in the service layer.

**Cons:**
- Requires a dedicated service in the Compose stack (adds memory overhead).
- Requires explicit migration management (Alembic) — schema changes must be scripted.

**Reason for selection:** PostgreSQL is the most capable open-source relational database available, with the best integration with the chosen ORM stack (SQLModel + asyncpg), strong typing, and ACID guarantees required for ticket and assignment consistency.

---

## 4. Consequences

### Positive
- Referential integrity is enforced at the database level — invalid foreign keys (e.g., ticket pointing to a non-existent category) are rejected.
- SQLModel generates table definitions from Python classes — schema and code remain in sync.
- ACID transactions ensure that a ticket assignment and its corresponding history log entry are always committed together or not at all.
- `asyncpg` allows all database operations to be non-blocking, preserving the performance of async FastAPI endpoints.

### Negative
- Schema changes require Alembic migrations — developers cannot simply add a column and restart.
- Two PostgreSQL containers in the Compose stack (application + Keycloak) consume additional RAM (~256 MB combined at idle).

### Risks
- Without QUIC-78 (migration support), schema changes in production require manual intervention and risk data loss.
- Long-running queries can block Uvicorn worker threads if not handled with appropriate async patterns.

### Mitigation Strategies
- Implement Alembic migrations as part of QUIC-78 before any production schema change.
- Use `asyncpg` driver exclusively — avoid synchronous SQLAlchemy operations in async endpoints.
- Pin the PostgreSQL image version (`postgres:16-alpine`) to prevent unexpected upgrades.

---

## 5. Technical Impact

- **Modules affected:** `core/db.py` (engine, session factory), all SQLModel model files, all service files that use `Session`.
- **APIs affected:** All endpoints that read or write relational data.
- **Database impact:** Primary application database. Keycloak uses a separate instance.
- **Network impact:** PostgreSQL listens on port 5432 inside the Docker network; not exposed externally in production.
- **Security impact:** Credentials managed via environment variables (`POSTGRES_USER`, `POSTGRES_PASSWORD`); database is network-isolated inside Docker.
- **Deployment impact:** `postgres_db` service with healthcheck; API container `depends_on: postgres_db: condition: service_healthy`.

---

## 6. Compliance with Requirements

- **Functional:** All relational entities stored with full referential integrity enforcement.
- **Consistency:** ACID transactions ensure multi-table writes (e.g., ticket + assignment + history) are atomic.
- **Performance:** `asyncpg` async driver preserves non-blocking I/O in the FastAPI async runtime.
- **Maintainability:** SQLModel schema definitions are co-located with Pydantic schemas — single source of truth for data shapes.

---


## 7. References

- **Related ADRs:** ADR-001 (FastAPI), ADR-004 (MongoDB), ADR-008 (Deployment)
- **Design documents:** QuickDesk Architecture Specification
- **External references:** [SQLModel documentation](https://sqlmodel.tiangolo.com), [asyncpg](https://magicstack.github.io/asyncpg/)
