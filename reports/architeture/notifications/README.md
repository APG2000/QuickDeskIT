# QuickDesk Notifications Architecture

This document describes how QuickDesk notification delivery works after the move to a dedicated push-notification worker and Redis Pub/Sub relay for real-time SSE delivery.

---

## 1. Overview

QuickDesk notifications now use a two-step pipeline:

1. The API publishes domain events to RabbitMQ.
2. The dedicated `push-notification-worker` consumes those events, persists push notifications in PostgreSQL, and republishes the resulting notification payload to Redis Pub/Sub.
3. Each API instance subscribes to Redis and forwards the payload to the SSE clients connected to that instance.

The frontend does not need to know about Redis or the worker split. It still consumes the same SSE endpoint.

---

## 2. Goals

- Keep notification delivery out of the API request path.
- Support horizontal scaling of the API without losing real-time notifications.
- Keep the frontend SSE contract unchanged.
- Preserve durable storage of notifications in PostgreSQL.
- Allow independent restart and deployment of the notification worker.

---

## 3. Main Components

### API

- Exposes the SSE endpoint used by the frontend.
- Stores local SSE subscribers in memory for the current process only.
- Subscribes to Redis Pub/Sub on startup.
- Republishs each Redis message to the local SSE queues attached to that API instance.

Relevant files:
- `api/src/integrations/sse/notification_stream.py`
- `api/src/routers/PushNotificationControler.py`
- `api/src/services/PushNotificationService.py`
- `api/src/main.py`

### RabbitMQ

- Acts as the event broker for domain events.
- Receives ticket and message events from the core application.
- Delivers those events to the dedicated push worker.

### Push Notification Worker

- Runs as a separate process in `notification_worker/push_notification_worker/`.
- Consumes RabbitMQ events with `pika`.
- Builds notification records and saves them to PostgreSQL.
- Publishes the saved notification payload to Redis Pub/Sub.

Relevant files:
- `notification_worker/push_notification_worker/rabbitmq/consumer.py`
- `notification_worker/push_notification_worker/core/db.py`
- `notification_worker/push_notification_worker/settings.py`
- `notification_worker/push_notification_worker/main.py`

### Redis

- Serves as the shared notification relay between API replicas.
- Carries the final notification payload after persistence.
- Allows any API instance to receive the notification and forward it to its own SSE clients.

### PostgreSQL

- Stores notification history.
- Powers unread counts, notification lists, mark-as-read, and deletion endpoints.

---

## 4. Delivery Flow

### 4.1 Event Creation

When a ticket changes or a message is sent, the application emits a domain event to RabbitMQ.

### 4.2 Worker Processing

The push worker:

1. consumes the RabbitMQ message,
2. loads the related ticket and notification settings,
3. decides which users should receive the push notification,
4. saves the notification into PostgreSQL,
5. publishes the saved notification payload to Redis Pub/Sub.

### 4.3 API Relay

Each API instance:

1. subscribes to the Redis notification channel,
2. receives the notification payload,
3. delivers it only to the local SSE connections for the matching user.

### 4.4 Frontend

The frontend keeps listening to the same SSE endpoint.
No UI change is required.

---

## 5. Why Redis Pub/Sub Solves Horizontal Scaling

Before this change, the SSE manager stored subscribers only in memory inside a single API process. That worked on one instance, but not when multiple replicas were running.

With Redis Pub/Sub:

- the worker publishes to one shared channel,
- every API instance receives the same notification event,
- each instance forwards the event to the users connected to that instance,
- no notification is trapped inside the wrong replica.

This is the real fix for horizontal scaling.

---

## 6. Runtime Contract

### Required environment variables

The push worker expects these values from Docker Compose:

- `POSTGRES_SERVER`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_PORT`
- `POSTGRES_DB`
- `RABBITMQ_USER`
- `RABBITMQ_PASSWORD`
- `RABBITMQ_HOST`
- `RABBITMQ_PORT`
- `RABBITMQ_VHOST`
- `RABBITMQ_EXCHANGE`
- `RABBITMQ_NOTIFICATION_QUEUE`
- `REDIS_URL`

The API expects:

- `REDIS_URL`
- its normal database, RabbitMQ, Keycloak, and storage settings

### Queue defaults

- `prefetch_count` is fixed in code to `10` for the push worker.

---

## 7. Current Behavior

- Notification records are persisted before the real-time event is emitted.
- A Redis failure falls back to local delivery inside the API process, so single-instance mode still works.
- The SSE contract remains the same for the browser client.
- The worker can be scaled independently from the API.

---

## 8. Files to Inspect

- `api/src/integrations/sse/notification_stream.py`
- `api/src/main.py`
- `api/src/routers/PushNotificationControler.py`
- `api/src/services/PushNotificationService.py`
- `notification_worker/push_notification_worker/rabbitmq/consumer.py`
- `notification_worker/push_notification_worker/core/db.py`
- `development/docker-compose.dev.yml`

---

## 9. Summary

The notification architecture is now split into three responsibilities:

- RabbitMQ handles domain event transport.
- The dedicated push worker handles notification creation and persistence.
- Redis Pub/Sub bridges real-time notification delivery across all API replicas.

This removes the in-process `notification_stream_manager` bottleneck for horizontal scale while keeping the frontend unchanged.
