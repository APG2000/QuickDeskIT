import logging

import pika

from settings import settings

logger = logging.getLogger(__name__)

DLX_EXCHANGE        = f"{settings.RABBITMQ_EXCHANGE}.dlx"
RETRY_QUEUE         = f"{settings.RABBITMQ_NOTIFICATION_QUEUE}.retry"
DLQ_QUEUE           = f"{settings.RABBITMQ_NOTIFICATION_QUEUE}.dlq"
DLQ_ROUTING_KEY     = "notification.dead"
RETRY_ROUTING_KEY   = "notification.retry"
RETRY_TTL_MS        = 30_000

MAX_RETRIES         = 3

ROUTING_KEYS = [
    "ticket.created",
    "ticket.assigned",
    "ticket.status_changed",
    "ticket.priority_changed",
    "ticket.closed",
    "ticket.reopened",
    "message.sent",
]


def _make_params() -> pika.ConnectionParameters:
    credentials = pika.PlainCredentials(
        settings.RABBITMQ_USER, settings.RABBITMQ_PASSWORD
    )
    return pika.ConnectionParameters(
        host=settings.RABBITMQ_HOST,
        port=settings.RABBITMQ_PORT,
        virtual_host=settings.RABBITMQ_VHOST,
        credentials=credentials,
        heartbeat=600,
        blocked_connection_timeout=300,
    )


def setup_topology() -> None:
    """Declare all exchanges, queues and bindings.

    Opens a dedicated short-lived connection so the consumer connection
    is not shared with topology setup.  Closes the connection when done.
    """
    conn = pika.BlockingConnection(_make_params())
    try:
        ch = conn.channel()


        ch.exchange_declare(
            exchange=settings.RABBITMQ_EXCHANGE,
            exchange_type="topic",
            durable=True,
        )
        logger.info(
            "topology.exchange_declared exchange=%s type=topic",
            settings.RABBITMQ_EXCHANGE,
        )

        ch.exchange_declare(
            exchange=DLX_EXCHANGE,
            exchange_type="direct",
            durable=True,
        )
        logger.info(
            "topology.exchange_declared exchange=%s type=direct",
            DLX_EXCHANGE,
        )


        ch.queue_declare(
            queue=settings.RABBITMQ_NOTIFICATION_QUEUE,
            durable=True,
            arguments={
                "x-dead-letter-exchange":    DLX_EXCHANGE,
                "x-dead-letter-routing-key": DLQ_ROUTING_KEY,
            },
        )
        logger.info(
            "topology.queue_declared queue=%s dlx=%s",
            settings.RABBITMQ_NOTIFICATION_QUEUE,
            DLX_EXCHANGE,
        )

        for key in ROUTING_KEYS:
            ch.queue_bind(
                queue=settings.RABBITMQ_NOTIFICATION_QUEUE,
                exchange=settings.RABBITMQ_EXCHANGE,
                routing_key=key,
            )

        ch.queue_bind(
            queue=settings.RABBITMQ_NOTIFICATION_QUEUE,
            exchange=settings.RABBITMQ_EXCHANGE,
            routing_key=RETRY_ROUTING_KEY,
        )
        logger.info(
            "topology.bindings_declared queue=%s keys=%s",
            settings.RABBITMQ_NOTIFICATION_QUEUE,
            ROUTING_KEYS + [RETRY_ROUTING_KEY],
        )

        ch.queue_declare(
            queue=RETRY_QUEUE,
            durable=True,
            arguments={
                "x-dead-letter-exchange":    settings.RABBITMQ_EXCHANGE,
                "x-dead-letter-routing-key": RETRY_ROUTING_KEY,
                "x-message-ttl":             RETRY_TTL_MS,
            },
        )
        logger.info(
            "topology.retry_queue_declared queue=%s ttl_ms=%d",
            RETRY_QUEUE,
            RETRY_TTL_MS,
        )


        ch.queue_declare(
            queue=DLQ_QUEUE,
            durable=True,
        )
        ch.queue_bind(
            queue=DLQ_QUEUE,
            exchange=DLX_EXCHANGE,
            routing_key=DLQ_ROUTING_KEY,
        )
        logger.info(
            "topology.dlq_declared queue=%s exchange=%s routing_key=%s",
            DLQ_QUEUE,
            DLX_EXCHANGE,
            DLQ_ROUTING_KEY,
        )

        logger.info(
            "topology.setup_complete exchange=%s queue=%s retry=%s dlq=%s",
            settings.RABBITMQ_EXCHANGE,
            settings.RABBITMQ_NOTIFICATION_QUEUE,
            RETRY_QUEUE,
            DLQ_QUEUE,
        )
    finally:
        try:
            conn.close()
        except Exception:
            pass