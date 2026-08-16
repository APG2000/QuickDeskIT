# ADR-005 — RabbitMQ for Event-Driven Notifications

**Date:** 2026-02-28  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-001, ADR-003

---

## 1. Context

QuickDesk must notify users and technicians when significant events occur: a ticket is created, assigned, closed, reopened, its priority changes, or a new message is sent. These notifications must not block the HTTP request that triggered the event — sending an email inside a request handler would add latency and create a failure mode where a slow SMTP server degrades the user experience.

Additionally, the notification delivery logic (email formatting, SMTP communication) should be isolated from the core application logic so that new notification channels can be added (e.g., in-app dashboard notifications, push notifications) without modifying the ticket or message services.

### System Constraints

- Notification delivery (currently email) must not add latency to HTTP responses.
- The application and the notification delivery component must be independently deployable and restartable.
- The same event infrastructure must be extensible to support additional channels in the future (QUIC-54).
- The system must handle delivery failures gracefully — a failed email must not roll back the database transaction that created the ticket.

### Functional Requirements

- Publish events when tickets are created, assigned, closed, reopened, or change priority.
- Publish events when messages are sent between users and technicians.
- Consume events in a separate worker process and dispatch notifications to the appropriate channel.

### Non-functional Requirements

- Fire-and-forget semantics: the API publishes and returns immediately.
- At-least-once delivery for events (acknowledged only after processing).
- The broker must be self-hostable as a Docker container.
- Events must survive broker restarts (durable queues).

---

## 2. Decision

Adopt **RabbitMQ 3.13** with a topic exchange as the message broker for event-driven notifications in QuickDesk.

Scope of this decision:
- All domain events (ticket lifecycle, message sent) are published to a topic exchange by the FastAPI API service via `EventPublisher`.
- A dedicated `email-worker` container consumes events from a durable queue bound to the exchange and dispatches email notifications.
- Each event type is a separate routing key (`ticket.created`, `ticket.assigned`, `ticket.closed`, etc.).
- The `email-worker` is extensible via a handler registry — adding a new event type requires only a new handler file.

---

## 3. Alternatives Considered

### 3.1 Alternative A — Direct SMTP from the API

**Description:** Send emails synchronously inside the FastAPI endpoint that triggers the event.

**Pros:**
- No additional infrastructure — no broker required.
- Simplest possible implementation.

**Cons:**
- SMTP latency (100–3000 ms) added directly to every ticket creation or assignment response.
- A failed SMTP connection causes the HTTP request to fail or time out.
- Retry logic must be implemented inside the request handler.
- Notification logic is coupled to the request handler — difficult to add new channels.

**Reason for rejection:** Synchronous SMTP inside HTTP handlers violates the requirement for low-latency responses and creates an unacceptable coupling between notification delivery and core business logic.

---

### 3.2 Alternative B — Celery with Redis

**Description:** Use Celery as a task queue backed by Redis for deferred notification delivery.

**Pros:**
- Mature Python ecosystem — widely used for background tasks in Django/Flask/FastAPI projects.
- Built-in retry, scheduling, and result backend.

**Cons:**
- Requires Redis as a broker — adds a dependency not otherwise needed in the stack.
- Celery's worker model is synchronous by default — async support (Celery with asyncio) is experimental and complex.
- Celery's task serialisation (pickle by default) can be a security risk if not configured carefully.
- Introduces a Python dependency that must be maintained in sync with the application.

**Reason for rejection:** RabbitMQ is a more appropriate broker for this use case (durable, standards-based AMQP). Celery adds a layer of indirection without benefit when the worker can consume directly from RabbitMQ using pika — the protocol RabbitMQ natively speaks.

---

### 3.3 Chosen — RabbitMQ 3.13 with pika

**Description:** AMQP-based message broker with topic exchange routing, consumed by a standalone Python worker using the pika library.

**Pros:**
- Decouples event publishing (API) from event handling (worker) — the API publishes and returns immediately.
- Durable queues survive broker restarts — no event loss on container restart.
- Topic exchange with routing keys allows fine-grained subscription: the email worker subscribes to all `ticket.*` and `message.*` events.
- The handler registry pattern (`handlers/registry.py`) allows adding new event types without modifying the consumer loop.
- RabbitMQ management UI (port 15672) provides visibility into queue depth and consumer status during development.
- pika is a lightweight, pure-Python AMQP client — no heavy framework dependency.

**Cons:**
- RabbitMQ requires ~150 MB RAM at idle.
- pika is synchronous — the email worker runs in a blocking loop, which is appropriate for a dedicated consumer process but means async patterns are not available in the worker.
- Message acknowledgement logic must be implemented manually (basic_ack / basic_nack).

**Reason for selection:** RabbitMQ provides durable, standards-based message delivery with zero coupling between the API and the notification worker. The handler registry pattern satisfies the extensibility requirement for future notification channels.

---

## 4. Consequences

### Positive
- Ticket creation, assignment, and all other domain events return HTTP responses in under 10 ms regardless of email delivery speed.
- A failed email delivery (SMTP error) does not affect the database transaction or the HTTP response — the event is nacked and can be retried or inspected in the RabbitMQ management UI.
- Adding a new notification channel (in-app dashboard, push notifications) requires only a new handler in the worker — no changes to the API.
- The worker can be restarted independently of the API without losing events (events accumulate in the durable queue).

### Negative
- Eventual delivery: notifications are sent asynchronously — there is a small delay between the triggering event and the email arriving.
- The email worker must be deployed and monitored separately from the API.
- AMQP topology (exchange, queue, bindings) must be configured consistently between the API publisher and the worker consumer.

### Risks
- If the RabbitMQ queue grows unbounded (worker is down for an extended period), memory pressure on the broker can cause it to page messages to disk, degrading performance.
- If `basic_nack` is called with `requeue=False`, failed messages are discarded — a dead-letter queue should be configured for production.

### Mitigation Strategies
- Configure `prefetch_count=1` in the worker to prevent over-fetching from the queue.
- Add a dead-letter exchange (DLX) in production to capture failed messages for inspection.
- Monitor queue depth via the RabbitMQ management API or as part of QUIC-11 (metrics and monitoring).

---

## 5. Technical Impact

- **Modules affected:** `integrations/rabbitmq/publisher.py`, `integrations/rabbitmq/connection.py`, `integrations/events/ticket.py`, `integrations/events/message.py`, entire `notification_worker/email_worker/` package.
- **APIs affected:** Indirectly — every endpoint that creates, modifies, or closes a ticket, and every message send endpoint.
- **Database impact:** None directly. The worker reads events from RabbitMQ and sends emails — it does not write to the database.
- **Network impact:** RabbitMQ listens on port 5672 (AMQP) inside Docker. Management UI on port 15672 is exposed in development only.
- **Security impact:** RabbitMQ credentials (`RABBITMQ_USER`, `RABBITMQ_PASSWORD`, `RABBITMQ_VHOST`) managed via environment variables.
- **Deployment impact:** `rabbitmq` service with healthcheck; both the API and the email worker depend on RabbitMQ being healthy before starting.

---

## 6. Compliance with Requirements

- **Decoupling:** API and notification delivery are fully decoupled — publish and return immediately.
- **Durability:** Durable queues persist events across broker restarts.
- **Extensibility:** Handler registry allows new channels without modifying publisher or consumer loop (QUIC-54).
- **Reliability:** At-least-once delivery with explicit acknowledgement (`basic_ack` / `basic_nack`).

---

## 7. References

- **Related ADRs:** ADR-001 (FastAPI), ADR-008 (Deployment)
- **Design documents:** QuickDesk Architecture Specification
- **External references:** [RabbitMQ documentation](https://www.rabbitmq.com/documentation.html), [pika](https://pika.readthedocs.io)
