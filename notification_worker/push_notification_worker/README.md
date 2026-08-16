# Push Notification Worker

Worker that consumes ticket events from RabbitMQ, creates PushNotification rows and stores them in the database.

Run with the same DB/RabbitMQ env vars as the API. In development mount the `../api/src` folder so the worker can import the shared models and DB engine.

Required env vars:
- `RABBITMQ_USER`, `RABBITMQ_PASSWORD`, `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_VHOST`, `RABBITMQ_EXCHANGE`, `RABBITMQ_NOTIFICATION_QUEUE`
- `POSTGRES_*` (or `PGSQL_DATABASE_URI`) — same DB used by the API
