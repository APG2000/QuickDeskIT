import asyncio
import json
import logging
import os
import threading
from contextlib import suppress

import redis
import redis.asyncio as aioredis

from src.models.PushNotification import PushNotificationResponse

logger = logging.getLogger(__name__)

REDIS_URL = os.getenv("REDIS_URL")
REDIS_NOTIFICATION_CHANNEL = os.getenv("REDIS_NOTIFICATION_CHANNEL")

_RECONNECT_BASE = 1.0
_RECONNECT_MAX = 60.0


class NotificationStreamManager:
    def __init__(self) -> None:
        self._loop: asyncio.AbstractEventLoop | None = None
        self._subscribers: dict[str, set[asyncio.Queue[PushNotificationResponse]]] = {}
        self._lock = threading.RLock()
        self._stopping = False
        self._redis_writer: redis.Redis | None = None
        self._redis_reader: aioredis.Redis | None = None
        self._pubsub: aioredis.client.PubSub | None = None
        self._listener_task: asyncio.Task | None = None
        self._use_redis = bool(REDIS_URL)

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        with self._lock:
            self._loop = loop

    async def startup(self) -> None:
        self._stopping = False
        if not self._use_redis:
            logger.info("notification.stream_started mode=single_instance")
            return

        if not await self._connect():
            logger.error("notification.stream_start_failed falling back to local delivery")
            self._use_redis = False
            return

        self._listener_task = asyncio.create_task(self._listener(), name="notification-listener")
        logger.info("notification.stream_started mode=redis channel=%s", REDIS_NOTIFICATION_CHANNEL)

    async def shutdown(self) -> None:
        self._stopping = True
        if self._listener_task:
            self._listener_task.cancel()
            with suppress(asyncio.CancelledError):
                await self._listener_task
        await self._disconnect()

    async def _connect(self) -> bool:
        """Cria ligações Redis de raiz. Retorna True se bem sucedido."""
        try:
            await self._disconnect()  # garante que não há ligações penduradas
            self._redis_writer = redis.from_url(REDIS_URL, encoding="utf-8", decode_responses=True)
            self._redis_reader = aioredis.from_url(
                REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
                socket_keepalive=True,
                health_check_interval=30,
            )
            self._pubsub = self._redis_reader.pubsub()
            await self._pubsub.subscribe(REDIS_NOTIFICATION_CHANNEL)
            return True
        except Exception:
            logger.exception("notification.redis_connect_failed")
            return False

    async def _disconnect(self) -> None:
        """Fecha todas as ligações Redis de forma limpa."""
        if self._pubsub:
            with suppress(Exception):
                await self._pubsub.unsubscribe(REDIS_NOTIFICATION_CHANNEL)
            with suppress(Exception):
                await self._pubsub.aclose()
            self._pubsub = None
        if self._redis_reader:
            with suppress(Exception):
                await self._redis_reader.aclose()
            self._redis_reader = None
        if self._redis_writer:
            with suppress(Exception):
                self._redis_writer.close()
            self._redis_writer = None

    def clear(self) -> None:
        with self._lock:
            self._subscribers.clear()
            self._loop = None

    def subscribe(self, user_id: str) -> asyncio.Queue[PushNotificationResponse]:
        queue: asyncio.Queue[PushNotificationResponse] = asyncio.Queue()
        with self._lock:
            self._subscribers.setdefault(user_id, set()).add(queue)
        return queue

    def unsubscribe(self, user_id: str, queue: asyncio.Queue[PushNotificationResponse]) -> None:
        with self._lock:
            queues = self._subscribers.get(user_id)
            if not queues:
                return
            queues.discard(queue)
            if not queues:
                self._subscribers.pop(user_id, None)

    def publish(self, notification: PushNotificationResponse) -> None:
        """
        Chamado de contextos síncronos ou assíncronos.
        O writer Redis síncrono não bloqueia o event loop de forma significativa
        para payloads pequenos, mas é isolado do reader async intencionalmente.
        """
        if self._use_redis and self._redis_writer:
            try:
                payload = notification.model_dump(mode="json")
                self._redis_writer.publish(
                    REDIS_NOTIFICATION_CHANNEL,
                    json.dumps(payload, ensure_ascii=False),
                )
                return
            except Exception:
                logger.exception("notification.publish_failed falling back to local delivery")

        self._deliver_locally(notification)

    async def _listener(self) -> None:
        delay = _RECONNECT_BASE

        while not self._stopping:
            try:
                await self._poll_loop()
                # _poll_loop saiu limpo (stopping=True)
                return
            except asyncio.CancelledError:
                return
            except Exception:
                if self._stopping:
                    return
                logger.exception("notification.listener_crashed delay=%.1fs", delay)
                await asyncio.sleep(delay)
                delay = min(delay * 2, _RECONNECT_MAX)  # backoff exponencial

                if not await self._connect():
                    logger.warning("notification.reconnect_failed will retry in %.1fs", delay)
                    continue

                delay = _RECONNECT_BASE  # reset após reconnect bem-sucedido
                logger.info("notification.reconnected channel=%s", REDIS_NOTIFICATION_CHANNEL)

    async def _poll_loop(self) -> None:
        """Loop interno de polling. Lança exceção se algo correr mal."""
        while not self._stopping:
            if self._pubsub is None:
                raise RuntimeError("pubsub is None")

            try:
                message = await self._pubsub.get_message(
                    ignore_subscribe_messages=True,
                    timeout=1.0,
                )
            except asyncio.CancelledError:
                if self._stopping:
                    return
                raise

            if message is None:
                continue

            try:
                payload = json.loads(message["data"])
                notification = PushNotificationResponse.model_validate(payload)
                self._deliver_locally(notification)
            except Exception:
                logger.exception("notification.message_parse_error data=%r", message.get("data"))

    def _deliver_locally(self, notification: PushNotificationResponse) -> None:
        with self._lock:
            queues = list(self._subscribers.get(notification.userID, set()))
            loop = self._loop

        if not queues or loop is None or not loop.is_running():
            return

        for queue in queues:
            loop.call_soon_threadsafe(queue.put_nowait, notification)


notification_stream_manager = NotificationStreamManager()