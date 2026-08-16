# GDPR Compliance — QuickDesk

> **Version:** 1.0  
> **Last updated:** 2026-05-30  
> **Applicable regulation:** GDPR (EU) 2016/679

---

## 1. Personal Data Inventory

The following table identifies where personal data is stored across the platform and which components can access it.

| Data | Location | Field(s) | Access |
|---|---|---|---|
| Name, email, username | Keycloak | user profile | API (via Admin API), Frontend |
| Ticket creator name | PostgreSQL — `ticketbase` | `creatorName` | API, Frontend |
| Ticket creator UUID | PostgreSQL — `ticketbase` | `userID` | API |
| Worker name (desnormalizado) | PostgreSQL — `ticketbase`, `ticketassignment`, `tickethistory` | `assignedWorkerName` | API, Frontend |
| Message sender name | MongoDB — `messages` | `senderName` | API, Frontend |
| Message sender UUID | MongoDB — `messages` | `senderID` | API |
| Message content | MongoDB — `messages` | `content` | API, Frontend |
| Message attachments | MinIO — `attachments` bucket | object key stored in `messages.attachments[].fileKey` | API (presigned URL) |
| Profile picture | MinIO — `profile-pics` bucket | prefixed by `userID` | API |
| Push notifications | PostgreSQL — `pushnotification` | `userID`, `message` | API, Frontend |
| Form submissions | MongoDB — `formsubmissions` | form field values | API |
| Operational logs | Loki / JSON logs | structured fields (no email/name logged) | Grafana (ops team) |

---

## 2. Right to be Forgotten — Anonymization Flow

QuickDesk implements **Abordagem C** (Immediate Anonymization with Audit Log):

- The user requests deletion via **Settings → Security → Delete My Data**
- An audit log entry is created immediately (`GdprDeletionLog`, status: `pending`)
- Anonymization is executed synchronously in the following order:

### 2.1 What is anonymized / deleted

| Component | Action |
|---|---|
| `ticketbase.creatorName` | → `[Deleted User]` |
| `ticketbase.userID` | → tombstone UUID `00000000-0000-0000-0000-000000000000` |
| `messages.senderName` | → `[Deleted User]` |
| `messages.senderID` | → `"deleted"` |
| `messages.attachments` | files deleted from MinIO, field cleared |
| MinIO profile picture | permanently deleted |
| `pushnotification` rows | permanently deleted |
| Keycloak account | permanently deleted |

### 2.2 What is preserved (operational/audit data)

| Component | Reason |
|---|---|
| `ticketbase` rows | operational integrity — tickets are not deleted |
| `ticketbase.description` | operational context |
| `messages.content` | operational context — message text is not personal data per se |
| `tickethistory` rows | immutable audit trail |
| `ticketassignment` rows | operational record |
| `ticketrating` rows | statistical data |
| `formsubmissions` | operational record of the support request |
| `assignedWorkerName` | worker data, not the requesting user's data |

### 2.3 Audit log

Every anonymization request is recorded in the `gdprdeletionlog` PostgreSQL table:

```
id, user_id, requested_at, executed_at,
tickets_anonymized, messages_anonymized, attachments_deleted,
notifications_deleted, status, error_detail
```

The `user_id` field retains the original UUID as a non-reversible reference for audit purposes. This UUID has no corresponding account in Keycloak after deletion.

---

## 3. API Endpoint

```
POST /api/gdpr/{user_id}/anonymize
Authorization: Bearer <token>
```

- Can be called by the user themselves or by an `ORG_ADMIN`
- Returns a `GdprDeletionLogRead` object with the anonymization summary
- On success, the frontend logs the user out automatically

---

## 4. Data Retention Policy

| Data type | Retention | Justification |
|---|---|---|
| Active user data (Keycloak) | Until account deletion | Necessary for platform operation |
| Ticket operational data | Indefinite | Operational integrity, no personal identifiers after anonymization |
| Message content | Indefinite | Operational context, sender identity removed on deletion |
| Message attachments | Until user deletion | Deleted as part of Right to Erasure flow |
| Profile pictures | Until user deletion | Deleted as part of Right to Erasure flow |
| Push notifications | Until user deletion | Deleted as part of Right to Erasure flow |
| GDPR audit logs (`gdprdeletionlog`) | Indefinite | Accountability requirement (Art. 5(2) GDPR) |
| Operational logs (Loki) | 30 days (log rotation) | Configured via Docker logging `max-file: 5 × 50MB` |

---

## 5. Logging Policy

Structured logs produced by the API (`structlog` / JSON format) must not contain:
- User email addresses
- User full names
- Message content

Permitted in logs: `user_id` (UUID), `ticket_id`, event type, HTTP status, duration.

---

## 6. How to Update the Anonymization Flow

If new personal data fields are added to the data model:

1. Identify the field and its location (PostgreSQL / MongoDB / MinIO)
2. Add anonymization logic to the appropriate method in `api/src/services/gdprService.py`
3. Update this document (Section 2.1 and Section 1)
4. Update the `GdprDeletionLog` counters if a new category of data is added