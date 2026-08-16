# ADR-012 — RabbitMQ Reliability: Retry Queue and Dead Letter Queue

**Status:** Accepted  
**Date:** 2026-05-30  
**Scope:** API publisher · Email worker · Push notification worker

---

## Context

The original RabbitMQ integration had several reliability gaps:

- The API publisher had no retry logic — a transient network hiccup would lose
  the event permanently after the DB was already committed.
- The email worker discarded failed messages with `basic_nack(requeue=False)`
  and no DLQ, making transient failures (e.g. SMTP timeouts) invisible.
- The push notification worker used `basic_nack(requeue=True)` for DB errors,
  which could cause infinite requeue loops if the DB was persistently down.
- Neither worker had a Dead Letter Queue for post-mortem inspection.
- The API depended on RabbitMQ with `service_started` instead of `service_healthy`,
  causing race conditions on startup.

---

## Decision

### 1. RabbitMQ Topology

Two separate topologies are maintained — one per worker — but they follow the
same structure:

```
Exchange principal  quickdesk.events          topic    durable
Exchange DLX        quickdesk.events.dlx       direct   durable

Fila principal      quickdesk.<worker>
  x-dead-letter-exchange:    quickdesk.events.dlx
  x-dead-letter-routing-key: <worker>.dead

Fila de retry       quickdesk.<worker>.retry
  x-dead-letter-exchange:    quickdesk.events     (devolve ao exchange principal)
  x-dead-letter-routing-key: <worker>.retry        (routing key para re-entrega)
  x-message-ttl:             30 000 ms

Fila DLQ            quickdesk.<worker>.dlq
  bound ao DLX exchange com routing key <worker>.dead
```

Where `<worker>` is `email` or `notifications`.

### 2. Retry Policy

Each message carries an `x-retry-count` header (integer, default 0).

| Condition | Action |
|---|---|
| Transient processing error AND `retry_count < 3` | Publish to retry queue with `x-retry-count + 1` → `basic_ack` |
| Transient processing error AND `retry_count >= 3` | Publish directly to DLQ → `basic_ack` |
| Irrecoverable error (invalid JSON, unknown event type) | `basic_ack` immediately — no retry |
| Retry/DLQ publish itself fails | `basic_nack(requeue=True)` as last resort |

**Retry timing:** Messages in the retry queue expire after **30 seconds** (TTL),
after which they are re-routed to the main exchange and re-delivered to the
main queue.

**Total maximum window per message:** 3 retries × 30 s ≈ **90 seconds**.

### 3. Publisher Retry Policy (API)

The `EventPublisher.publish()` method retries up to **3 times** with exponential
backoff before giving up:

| Attempt | Delay before attempt |
|---|---|
| 1 (initial) | — |
| 2 | 2 s |
| 3 | 4 s |
| — abandoned — | 8 s waited, error logged at ERROR |

On each retry the channel and exchange are reset so `_ensure_connected` forces
a full re-declaration.  This handles the case where `aio_pika.RobustConnection`
silently restored the TCP connection but the channel is still invalid.

If all attempts fail, the error is **logged at ERROR level and swallowed**.
The HTTP response is not affected — the DB commit already succeeded.

### 4. Consumer Reconnect

Both workers use the same reconnect loop in `main.py`:

```
Attempt 1 → wait 5 s
Attempt 2 → wait 10 s
Attempt 3 → wait 30 s
Attempt 4+ → wait 60 s
```

On each reconnect a new `RabbitMQConsumer` is instantiated, which re-declares
the full topology before starting to consume.  This ensures queues, exchanges
and bindings are restored after a RabbitMQ restart.

### 5. Docker Compose Health Dependency

The `api` service now depends on `rabbitmq` with `condition: service_healthy`
(previously `service_started`).  The RabbitMQ healthcheck uses
`rabbitmq-diagnostics ping` on a 10 s interval with 5 retries.

---

## Consequences

### Positive

- Transient failures (network blips, SMTP timeouts, DB hiccups) are retried
  automatically within a 90 s window.
- Messages that cannot be processed are preserved in the DLQ for manual
  inspection and replay instead of being silently discarded.
- Publisher failures no longer propagate HTTP 500 to the user when the DB
  operation succeeded.
- Logs clearly distinguish: `publisher.published`, `publisher.publish_failed`,
  `publisher.publish_abandoned`, `consumer.retry_scheduled`, `consumer.dlq_routed`.

### Trade-offs

- **At-least-once delivery:** a message may be processed more than once if the
  worker crashes after processing but before acking.  Handlers must be
  idempotent (email sends are already idempotent by nature — a duplicate email
  is the worst case).
- **30 s retry delay** introduces latency for transient failures.  This is
  acceptable for notification use cases.
- The DLQ must be monitored.  Alerts should be configured in Grafana/Loki when
  `consumer.dlq_routed` events appear.

---

## DLQ Monitoring Recommendation

Configure a Loki alert on the log event `consumer.dlq_routed` or
`push_worker.dlq_routed` to notify the on-call team when messages are routed
to the DLQ.  Manual replay can be done by republishing from the DLQ queue to
the main exchange using the RabbitMQ Management UI or `rabbitmqadmin`.
