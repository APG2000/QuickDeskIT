"""
api/src/core/connection_manager.py

Gere conexões WebSocket activas por ticket com Redis pub/sub.
Cada réplica FastAPI mantém as suas conexões locais.
O Redis propaga broadcasts entre réplicas.

Sem Redis (REDIS_URL não definido): funciona em modo single-instance.
Com Redis: suporta N réplicas sem perder mensagens.
"""

import asyncio
import json
import logging
import os
import socket
from collections import defaultdict

from fastapi import WebSocket

logger = logging.getLogger(__name__)

REDIS_URL  = os.getenv("REDIS_URL")
HOSTNAME   = socket.gethostname()
WS_CHANNEL = "ticket:*"


class ConnectionManager:

    def __init__(self) -> None:
        self._local: dict[int, list[WebSocket]] = defaultdict(list)
        self._redis   = None
        self._pubsub  = None
        self._task: asyncio.Task | None = None
        self._use_redis = bool(REDIS_URL)

    # ── Lifecycle ─────────────────────────────────────────────────────────────

    async def startup(self) -> None:
        if not self._use_redis:
            logger.info("ws.manager_started mode=single_instance")
            return

        try:
            import redis.asyncio as aioredis
            self._redis  = aioredis.from_url(
                REDIS_URL, encoding="utf-8", decode_responses=True
            )
            self._pubsub = self._redis.pubsub()
            await self._pubsub.psubscribe(WS_CHANNEL)
            self._task   = asyncio.create_task(self._listener())
            logger.info("ws.manager_started mode=redis url=%s", REDIS_URL)
        except Exception:
            logger.exception("ws.redis_startup_failed — a usar modo single_instance")
            self._use_redis = False

    async def shutdown(self) -> None:
        if self._task:
            self._task.cancel()
        if self._pubsub:
            await self._pubsub.punsubscribe(WS_CHANNEL)
        if self._redis:
            await self._redis.aclose()
        logger.info("ws.manager_stopped")

    # ── API pública ───────────────────────────────────────────────────────────

    async def connect(self, ticket_id: int, ws: WebSocket) -> None:
        await ws.accept()
        self._local[ticket_id].append(ws)
        logger.info(
            "ws.connected ticket_id=%s replica=%s local_count=%s",
            ticket_id, HOSTNAME, len(self._local[ticket_id]),
        )

    def disconnect(self, ticket_id: int, ws: WebSocket) -> None:
        conns = self._local.get(ticket_id, [])
        if ws in conns:
            conns.remove(ws)
        if not conns and ticket_id in self._local:
            del self._local[ticket_id]
        logger.info(
            "ws.disconnected ticket_id=%s replica=%s",
            ticket_id, HOSTNAME,
        )

    async def broadcast(self, ticket_id: int, payload: dict) -> None:
        if self._use_redis and self._redis:
            try:
                msg = json.dumps({"ticket_id": ticket_id, "payload": payload})
                await self._redis.publish(f"ticket:{ticket_id}", msg)
                logger.debug("ws.published ticket_id=%s", ticket_id)
                return
            except Exception:
                logger.exception("ws.redis_publish_failed ticket_id=%s — fallback local", ticket_id)

        await self._send_local(ticket_id, payload)

    # ── Interno ───────────────────────────────────────────────────────────────

    async def _listener(self) -> None:
        try:
            async for msg in self._pubsub.listen():
                if msg["type"] not in ("pmessage", "message"):
                    continue
                try:
                    data      = json.loads(msg["data"])
                    ticket_id = int(data["ticket_id"])
                    payload   = data["payload"]
                    await self._send_local(ticket_id, payload)
                except Exception:
                    logger.exception("ws.listener_parse_error")
        except asyncio.CancelledError:
            pass
        except Exception:
            logger.exception("ws.listener_crashed")

    async def _send_local(self, ticket_id: int, payload: dict) -> None:
        dead: list[WebSocket] = []
        for ws in list(self._local.get(ticket_id, [])):
            try:
                await ws.send_json(payload)
            except Exception:
                logger.warning("ws.send_failed ticket_id=%s — removing", ticket_id)
                dead.append(ws)
        for ws in dead:
            self.disconnect(ticket_id, ws)

    def local_count(self, ticket_id: int) -> int:
        return len(self._local.get(ticket_id, []))


manager = ConnectionManager()
