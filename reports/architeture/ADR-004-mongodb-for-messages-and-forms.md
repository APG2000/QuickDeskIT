# ADR-004 — MongoDB for Messages and Form Submissions

**Date:** 2026-02-28  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-001, ADR-003

---

## 1. Context

QuickDesk has two data domains with structural characteristics that differ significantly from the relational ticket/organisation data stored in PostgreSQL:

1. **Ticket messages** — conversational content between users and technicians, potentially including file attachment metadata. The structure of a message is relatively stable but the number of messages per ticket is unbounded and queries are always scoped to a single ticket.

2. **Form submissions and form field definitions** — each service category has a dynamically configured form with a variable number of fields (text, select, file, checkbox, etc.). The form structure is defined by administrators and can change independently of the application schema. Responses are stored as a list of field-value pairs whose shape varies per form.

Storing these in PostgreSQL would require either a rigid schema with many nullable columns (fragile) or a generic EAV (Entity-Attribute-Value) table (complex and slow to query). Both approaches trade away clarity for relational compliance in cases where relational structure provides no benefit.

### System Constraints

- Message queries are always filtered by `ticketID` — no cross-ticket join is ever needed.
- Form field definitions must be configurable at runtime by administrators without database migrations.
- File attachment metadata (MinIO object keys, MIME types, sizes) must be stored alongside the message that triggered the upload.
- An async Python client is required to integrate with the FastAPI async runtime.

---

## 2. Decision

Adopt **MongoDB** as the document store for ticket messages, form field definitions, and form submissions.

Scope of this decision:
- The `messages` collection stores all ticket messages, including embedded attachment metadata.
- The `form_fields`, `forms`, and `form_submissions` collections store the dynamic form infrastructure.
- Motor (async MongoDB driver) is used exclusively — no synchronous PyMongo calls inside async endpoints.
- All other application data (tickets, organisations, users, categories) remains in PostgreSQL (ADR-003).

---

## 3. Alternatives Considered

### 3.1 Alternative A — PostgreSQL JSONB columns

**Description:** Store variable-structure data (form fields, message attachments) as JSONB columns in PostgreSQL.

**Pros:**
- Single database — reduced operational complexity.
- JSONB supports indexing and querying nested keys.

**Cons:**
- Form field queries become complex JSON path expressions — difficult to maintain and test.
- JSONB loses the benefit of schema validation at the storage layer.
- Attachment arrays embedded in JSONB cannot be indexed efficiently for bulk queries.
- Mixing relational and document access patterns in the same service layer reduces clarity.

**Reason for rejection:** The access patterns for messages and forms are fundamentally document-oriented. Forcing them into JSONB columns produces code that is harder to read and maintain than a dedicated document store, without meaningful operational savings.

---

### 3.2 Alternative B — Redis (for messages only)

**Description:** Store messages in Redis as sorted sets (scored by timestamp), providing O(log N) retrieval.

**Pros:**
- Extremely fast reads and writes.
- Native TTL support for automatic expiry.

**Cons:**
- Redis is not a durable store by default — messages could be lost on restart without RDB/AOF configuration.
- No native document structure — embedding attachment metadata alongside messages requires serialisation tricks.
- A separate persistent store would still be needed for form submissions.
- Introduces a fourth infrastructure dependency for a use case that MongoDB handles well.

**Reason for rejection:** Redis does not provide the durability or document structure required for persistent ticket messages. It would need to be paired with another store anyway, increasing complexity without benefit.

---

### 3.3 Chosen — MongoDB 7

**Description:** A document-oriented database with a flexible schema, native array support, and an async Python driver (Motor).

**Pros:**
- Document model maps naturally to messages (with embedded attachment arrays) and form submissions (with embedded field-value lists).
- Collections are schema-optional — form field structures can evolve without migrations.
- Motor provides a fully async API compatible with FastAPI's async runtime.
- PyObjectId (`bson.ObjectId`) integrates cleanly with Pydantic v2 models via custom validators.
- `find().sort().skip().limit()` query pattern covers all message retrieval use cases without joins.

**Cons:**
- Adds a second database technology to the stack — operators must understand both PostgreSQL and MongoDB.
- No referential integrity — `ticketID` in the `messages` collection is a plain integer; deleting a ticket does not cascade to MongoDB automatically.
- Schema validation at the storage layer must be implemented in the application (Pydantic models), not enforced by MongoDB itself.

**Reason for selection:** MongoDB's document model eliminates the schema impedance mismatch for messages and form submissions. The async Motor driver integrates cleanly with FastAPI. The absence of cross-collection joins is not a limitation — all message queries are scoped to a single ticket.

---

## 4. Consequences

### Positive
- Message creation is a single `insert_one` operation with an embedded attachment list — no join tables required.
- Form field schemas can be reconfigured by administrators at runtime without application restarts or database migrations.
- `messageService.py` and `formService.py` use a consistent async CRUD pattern (`find`, `insert_one`, `update_one`, `delete_one`) that is easy to read and test.
- Attachment metadata (MinIO object keys, filenames, MIME types, sizes) is stored directly in the message document — no additional table join needed to retrieve it.

### Negative
- Ticket deletion does not automatically remove associated messages — a compensating cleanup must be implemented in the service layer.
- The `ticketID` field in MongoDB is a plain integer with no foreign key constraint — invalid ticket references are possible if not validated at the application layer.
- Developers must understand two different query APIs (SQLModel/SQLAlchemy for PostgreSQL, Motor for MongoDB).

### Risks
- If the MongoDB container is restarted without a persistent volume, all messages and form data are lost.
- Large form submission volumes could cause the `form_submissions` collection to grow unbounded without a retention policy.

### Mitigation Strategies
- Always mount a named Docker volume for MongoDB data (`mongo_data:/data/db`).
- Validate `ticketID` against PostgreSQL before writing to MongoDB in all service methods.
- Implement a background cleanup task (or database trigger) to remove orphaned messages when tickets are deleted.

---

## 5. Technical Impact

- **Modules affected:** `core/mongo.py` (Motor client), `services/messageService.py`, `services/formService.py`, `models/message.py`, `models/forms.py`.
- **APIs affected:** `POST /api/messages/send`, `GET /api/messages/ticket/{id}`, all `/api/forms/*` endpoints.
- **Database impact:** Separate MongoDB container (`mongo:7`). Collections: `messages`, `form_fields`, `forms`, `form_submissions`.
- **Network impact:** MongoDB listens on port 27017 inside Docker; not exposed externally in production.
- **Security impact:** Credentials managed via `MONGO_INITDB_ROOT_USERNAME` / `MONGO_INITDB_ROOT_PASSWORD`; connection string includes credentials (`MONGO_URL`).
- **Deployment impact:** `mongo` service with healthcheck (`mongosh --eval "db.adminCommand('ping')"`); API container depends on MongoDB being healthy.

---

## 6. Compliance with Requirements

- **Functional:** Messages and form submissions stored with full attachment metadata; form fields configurable at runtime.
- **Performance:** Motor async driver preserves FastAPI non-blocking I/O; indexed `ticketID` field ensures sub-millisecond message retrieval per ticket.
- **Flexibility:** Document schema accommodates variable form field structures without migrations.
- **Durability:** Persistent Docker volume ensures data survives container restarts.

---

## 7. References

- **Related ADRs:** ADR-001 (FastAPI), ADR-003 (PostgreSQL), ADR-006 (MinIO)
- **Design documents:** QuickDesk Architecture Specification
- **External references:** [Motor documentation](https://motor.readthedocs.io), [MongoDB 7](https://www.mongodb.com/docs/)
