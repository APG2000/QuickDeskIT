import asyncio
import logging
import json

import aio_pika
from aio_pika import DeliveryMode, ExchangeType, Message

from src.core.settings import settings
from src.integrations.events.base import DomainEvent

logger = logging.getLogger(__name__)

_PUBLISH_RETRY_DELAYS: list[float] = [2.0, 4.0, 8.0]


class EventPublisher:

    def __init__(self) -> None:
        self.exchange_name = settings.RABBITMQ_EXCHANGE
        self._connection: aio_pika.RobustConnection | None = None
        self._channel: aio_pika.RobustChannel | None = None
        self._exchange: aio_pika.RobustExchange | None = None


    def _reset_channel(self) -> None:
        """Invalidate cached channel and exchange so the next call to
        _ensure_connected forces a full re-declaration."""
        self._channel = None
        self._exchange = None

    async def _ensure_connected(self) -> None:
        """Open connection + channel + exchange if any of them are absent or
        closed.  Resets stale channel state before re-declaring."""
        connection_stale = (
            self._connection is None or self._connection.is_closed
        )
        channel_stale = (
            self._channel is None or self._channel.is_closed
        )

        if connection_stale:
            logger.info(
                "[RabbitMQ] publisher.connecting host=%s vhost=%s exchange=%s",
                settings.RABBITMQ_HOST,
                settings.RABBITMQ_VHOST,
                self.exchange_name,
            )
            self._connection = await aio_pika.connect_robust(
                host=settings.RABBITMQ_HOST,
                port=settings.RABBITMQ_PORT,
                virtualhost=settings.RABBITMQ_VHOST,
                login=settings.RABBITMQ_USER,
                password=settings.RABBITMQ_PASSWORD,
                heartbeat=600,
            )
            self._reset_channel()
            channel_stale = True

        if channel_stale:
            self._channel = await self._connection.channel()
            self._exchange = await self._channel.declare_exchange(
                self.exchange_name,
                ExchangeType.TOPIC,
                durable=True,
            )
            logger.info(
                "[RabbitMQ] publisher.channel_ready exchange=%s",
                self.exchange_name,
            )


    async def publish(self, event: DomainEvent) -> None:
    
        body = json.dumps(event.model_dump(mode="json")).encode()
        last_exc: Exception | None = None

        for attempt, delay in enumerate(_PUBLISH_RETRY_DELAYS, start=1):
            try:
                await self._ensure_connected()
                await self._exchange.publish(
                    Message(body=body, delivery_mode=DeliveryMode.PERSISTENT),
                    routing_key=event.event_type,
                )
                logger.info(
                    "[RabbitMQ] publisher.published event=%s exchange=%s attempt=%d",
                    event.event_type,
                    self.exchange_name,
                    attempt,
                )
                return  

            except Exception as exc:
                last_exc = exc
                logger.warning(
                    "[RabbitMQ] publisher.publish_failed event=%s attempt=%d/%d "
                    "retry_in=%.1fs error=%s",
                    event.event_type,
                    attempt,
                    len(_PUBLISH_RETRY_DELAYS),
                    delay,
                    exc,
                )
                self._reset_channel()
                await asyncio.sleep(delay)
                
        logger.error(
            "[RabbitMQ] publisher.publish_abandoned event=%s exchange=%s "
            "attempts=%d error=%s",
            event.event_type,
            self.exchange_name,
            len(_PUBLISH_RETRY_DELAYS),
            last_exc,
            exc_info=last_exc,
        )

    async def close(self) -> None:
        if self._connection and not self._connection.is_closed:
            await self._connection.close()
            logger.info("[RabbitMQ] publisher.closed exchange=%s", self.exchange_name)