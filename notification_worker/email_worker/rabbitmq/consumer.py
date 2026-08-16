import json
import logging

import pika
from pika.adapters.blocking_connection import BlockingChannel

from rabbitmq.connection import RabbitMQConnection
from rabbitmq.topology import RabbitMQTopology, MAX_RETRIES, RETRY_QUEUE, DLQ_QUEUE
from handlers.registry import HANDLERS
from events.registry import EVENT_CLASSES
from settings import settings

logger = logging.getLogger(__name__)

_HEADER_RETRY_COUNT = "x-retry-count"


class RabbitMQConsumer:

    def __init__(self):
        self._conn     = RabbitMQConnection()
        self._topology = RabbitMQTopology()


    def start(self) -> None:
      
        self._topology.setup()

        channel = self._conn.connect()
        channel.basic_qos(prefetch_count=settings.PREFETCH_COUNT)
        channel.basic_consume(
            queue=settings.RABBITMQ_EMAIL_QUEUE,
            on_message_callback=self._on_message,
            auto_ack=False,
        )
        logger.info(
            "consumer.started queue=%s exchange=%s max_retries=%d retry_queue=%s dlq=%s",
            settings.RABBITMQ_EMAIL_QUEUE,
            settings.RABBITMQ_EXCHANGE,
            MAX_RETRIES,
            RETRY_QUEUE,
            DLQ_QUEUE,
            extra={"event": "consumer.started"},
        )
        channel.start_consuming()


    def _on_message(
        self,
        ch: BlockingChannel,
        method: pika.spec.Basic.Deliver,
        properties: pika.spec.BasicProperties,
        body: bytes,
    ) -> None:

        try:
            raw = json.loads(body.decode("utf-8"))
        except json.JSONDecodeError as exc:
            logger.warning(
                "consumer.invalid_json body_preview=%s error=%s",
                body[:200],
                exc,
                extra={"event": "consumer.invalid_json"},
            )
            # Irrecoverable — ack and discard.
            ch.basic_ack(delivery_tag=method.delivery_tag)
            return

        event_type  = raw.get("event_type", "")
        retry_count = self._get_retry_count(properties)

        logger.debug(
            "consumer.received event_type=%s retry_count=%d",
            event_type,
            retry_count,
            extra={"event": "consumer.received", "event_type": event_type},
        )

        event_class = EVENT_CLASSES.get(event_type)
        if not event_class:
            logger.warning(
                "consumer.unknown_event event_type=%s — discarding (irrecoverable)",
                event_type,
                extra={"event": "consumer.unknown_event", "event_type": event_type},
            )
            ch.basic_ack(delivery_tag=method.delivery_tag)
            return

        try:
            event   = event_class.model_validate(raw)
            handled = False

            for handler in HANDLERS:
                if handler.can_handle(event):
                    handler.handle(event)
                    handled = True
                    break

            if not handled:
                logger.warning(
                    "consumer.no_handler event_type=%s",
                    event_type,
                    extra={"event": "consumer.no_handler", "event_type": event_type},
                )

            ch.basic_ack(delivery_tag=method.delivery_tag)
            logger.debug(
                "consumer.acked event_type=%s",
                event_type,
                extra={"event": "consumer.acked", "event_type": event_type},
            )

        except Exception:
            logger.exception(
                "consumer.processing_error event_type=%s retry_count=%d",
                event_type,
                retry_count,
                extra={"event": "consumer.processing_error", "event_type": event_type},
            )
            self._handle_failure(ch, method, properties, body, event_type, retry_count)


    @staticmethod
    def _get_retry_count(properties: pika.spec.BasicProperties) -> int:
        """Read x-retry-count from message headers, defaulting to 0."""
        headers = properties.headers or {}
        try:
            return int(headers.get(_HEADER_RETRY_COUNT, 0))
        except (TypeError, ValueError):
            return 0

    def _build_retry_properties(
        self,
        properties: pika.spec.BasicProperties,
        retry_count: int,
    ) -> pika.BasicProperties:
        """Build new BasicProperties with incremented retry counter."""
        headers = dict(properties.headers or {})
        headers[_HEADER_RETRY_COUNT] = retry_count + 1
        return pika.BasicProperties(
            delivery_mode=2,       # persistent
            content_type=properties.content_type,
            headers=headers,
        )

    def _publish_to_queue(
        self,
        ch: BlockingChannel,
        queue: str,
        body: bytes,
        new_props: pika.BasicProperties,
    ) -> None:
        """Publish directly to a named queue using the default exchange."""
        ch.basic_publish(
            exchange="",   
            routing_key=queue,
            body=body,
            properties=new_props,
        )

    def _handle_failure(
        self,
        ch: BlockingChannel,
        method: pika.spec.Basic.Deliver,
        properties: pika.spec.BasicProperties,
        body: bytes,
        event_type: str,
        retry_count: int,
    ) -> None:
        """Route a failed message to the retry queue or DLQ."""
        new_props = self._build_retry_properties(properties, retry_count)

        if retry_count < MAX_RETRIES:
            try:
                self._publish_to_queue(ch, RETRY_QUEUE, body, new_props)
                ch.basic_ack(delivery_tag=method.delivery_tag)
                logger.warning(
                    "consumer.retry_scheduled event_type=%s retry_count=%d/%d "
                    "retry_queue=%s",
                    event_type,
                    retry_count + 1,
                    MAX_RETRIES,
                    RETRY_QUEUE,
                    extra={"event": "consumer.retry_scheduled", "event_type": event_type},
                )
            except Exception:
                logger.exception(
                    "consumer.retry_publish_failed event_type=%s — nacking for requeue",
                    event_type,
                    extra={"event": "consumer.retry_publish_failed", "event_type": event_type},
                )
                # Fallback: requeue so the message is not lost entirely.
                ch.basic_nack(delivery_tag=method.delivery_tag, requeue=True)
        else:
            try:
                self._publish_to_queue(ch, DLQ_QUEUE, body, new_props)
                ch.basic_ack(delivery_tag=method.delivery_tag)
                logger.error(
                    "consumer.dlq_routed event_type=%s retry_count=%d dlq=%s",
                    event_type,
                    retry_count,
                    DLQ_QUEUE,
                    extra={"event": "consumer.dlq_routed", "event_type": event_type},
                )
            except Exception:
                logger.exception(
                    "consumer.dlq_publish_failed event_type=%s — nacking without requeue",
                    event_type,
                    extra={"event": "consumer.dlq_publish_failed", "event_type": event_type},
                )
                ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)