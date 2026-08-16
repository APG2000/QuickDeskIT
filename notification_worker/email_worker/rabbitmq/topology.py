import logging

from rabbitmq.connection import RabbitMQConnection
from settings import settings

logger = logging.getLogger(__name__)

DLX_EXCHANGE       = f"{settings.RABBITMQ_EXCHANGE}.dlx"
RETRY_QUEUE        = f"{settings.RABBITMQ_EMAIL_QUEUE}.retry"
DLQ_QUEUE          = f"{settings.RABBITMQ_EMAIL_QUEUE}.dlq"
DLQ_ROUTING_KEY    = "email.dead"
RETRY_ROUTING_KEY  = "email.retry"   
RETRY_TTL_MS       = 30_000          

MAX_RETRIES        = 3


class RabbitMQTopology:

    def __init__(self):
        self._conn = RabbitMQConnection()

    def setup(self) -> None:
        channel = self._conn.connect()


        channel.exchange_declare(
            exchange=settings.RABBITMQ_EXCHANGE,
            exchange_type="topic",
            durable=True,
        )
        logger.info(
            "topology.exchange_declared exchange=%s type=topic",
            settings.RABBITMQ_EXCHANGE,
        )

        channel.exchange_declare(
            exchange=DLX_EXCHANGE,
            exchange_type="direct",
            durable=True,
        )
        logger.info(
            "topology.exchange_declared exchange=%s type=direct",
            DLX_EXCHANGE,
        )


        channel.queue_declare(
            queue=settings.RABBITMQ_EMAIL_QUEUE,
            durable=True,
            arguments={
                "x-dead-letter-exchange":    DLX_EXCHANGE,
                "x-dead-letter-routing-key": DLQ_ROUTING_KEY,
            },
        )
        logger.info(
            "topology.queue_declared queue=%s dlx=%s",
            settings.RABBITMQ_EMAIL_QUEUE,
            DLX_EXCHANGE,
        )

        main_routing_keys = [
            "ticket.created",
            "ticket.assigned",
            "ticket.status_changed",
            "ticket.priority_changed",
            "ticket.closed",
            "ticket.reopened",
            "message.sent",
        ]
        for key in main_routing_keys:
            channel.queue_bind(
                queue=settings.RABBITMQ_EMAIL_QUEUE,
                exchange=settings.RABBITMQ_EXCHANGE,
                routing_key=key,
            )

      
        channel.queue_bind(
            queue=settings.RABBITMQ_EMAIL_QUEUE,
            exchange=settings.RABBITMQ_EXCHANGE,
            routing_key=RETRY_ROUTING_KEY,
        )
        logger.info(
            "topology.bindings_declared queue=%s keys=%s",
            settings.RABBITMQ_EMAIL_QUEUE,
            main_routing_keys + [RETRY_ROUTING_KEY],
        )


        channel.queue_declare(
            queue=RETRY_QUEUE,
            durable=True,
            arguments={
                "x-dead-letter-exchange":    settings.RABBITMQ_EXCHANGE,
                "x-dead-letter-routing-key": RETRY_ROUTING_KEY,
                "x-message-ttl":             RETRY_TTL_MS,
            },
        )
        logger.info(
            "topology.retry_queue_declared queue=%s ttl_ms=%d dlx=%s routing_key=%s",
            RETRY_QUEUE,
            RETRY_TTL_MS,
            settings.RABBITMQ_EXCHANGE,
            RETRY_ROUTING_KEY,
        )


        channel.queue_declare(
            queue=DLQ_QUEUE,
            durable=True,
        )
        channel.queue_bind(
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
            settings.RABBITMQ_EMAIL_QUEUE,
            RETRY_QUEUE,
            DLQ_QUEUE,
        )