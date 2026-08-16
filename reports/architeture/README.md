# Architecture Decision Records — QuickDesk IT

This directory contains the Architecture Decision Records (ADRs) for the QuickDesk IT platform. An ADR is a short document that captures a significant architectural decision, the context that led to it, the alternatives considered, and the consequences of adopting it.

---

## Why ADRs?

Architecture decisions are made continuously during development. Without a record, the reasoning behind those decisions is lost. Future contributors then either repeat the same analysis, make contradictory decisions, or are afraid to change things they do not understand. ADRs solve this by making decisions explicit, traceable, and reviewable.

---

## Location

All ADRs live in `reports/architeture/`. They are plain Markdown files, versioned in Git alongside the code they describe.

---

## Naming Convention

```
ADR-NNN-short-title-in-kebab-case.md
```

| Part | Rule |
|---|---|
| `NNN` | Zero-padded three-digit sequence number (001, 002, …) |
| `short-title` | Lowercase kebab-case, ≤ 6 words, describes the decision (not the outcome) |

Examples:
- `ADR-001-adoption-of-fastapi.md`
- `ADR-005-rabbitmq-for-event-notifications.md`

---

## Status Values

Each ADR carries one of the following statuses in its header:

| Status | Meaning |
|---|---|
| `Proposed` | Under discussion — not yet adopted |
| `Accepted` | Adopted and in effect |
| `Deprecated` | Was adopted but is no longer the recommended approach |
| `Superseded by ADR-NNN` | Replaced by a newer decision |

---

## ADR Index

| ID | Title | Status | 
|---|---|---|
| [ADR-001](ADR-001-adoption-of-fastapi.md) | Adoption of FastAPI as Backend Framework | Accepted | 
| [ADR-002](ADR-002-keycloak-for-authentication.md) | Keycloak for Authentication and Identity Management | Accepted | 
| [ADR-003](ADR-003-postgresql-for-relational-data.md) | PostgreSQL as the Relational Database | Accepted | 
| [ADR-004](ADR-004-mongodb-for-messages-and-forms.md) | MongoDB for Messages and Form Submissions | Accepted | 
| [ADR-005](ADR-005-rabbitmq-for-event-notifications.md) | RabbitMQ for Event-Driven Notifications | Accepted | 
| [ADR-006](ADR-006-minio-for-file-storage.md) | MinIO for Object/File Storage | Accepted |
| [ADR-007](ADR-007-react-vite-frontend.md) | React with Vite as the Frontend Stack | Accepted | 
| [ADR-008](ADR-008-docker-compose-dokploy-deployment.md) | Docker Compose and Dokploy for Deployment | Accepted |
| [ADR-009](ADR-009-traefik-as-reverse-proxy.md) | Traefik as Reverse Proxy and TLS Terminator | Accepted | 
| [ADR-010](ADR-010-auto-assignment-algorithm.md) | Automatic Ticket Assignment Algorithm | Accepted |

---
