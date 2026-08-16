import asyncio
import logging
import os
from typing import Any

import socketio
from fastapi import HTTPException
from sqlmodel import Session
from urllib.parse import quote
from src.core.db import engine
from src.core.ownership import get_ticket_or_403
from src.core.security import token_verifier

logger = logging.getLogger(__name__)

cors_env = os.getenv("CORS_ORIGINS")
cors_allowed_origins = [origin.strip() for origin in cors_env.split(",") if origin.strip()]

_user     = os.getenv("RABBITMQ_USER", "")
_password = os.getenv("RABBITMQ_PASSWORD", "")
_host     = os.getenv("RABBITMQ_HOST", "rabbitmq")
_port     = os.getenv("RABBITMQ_PORT", "5672")
_vhost    = os.getenv("RABBITMQ_VHOST", "/")

_rabbitmq_url = (
    f"amqp://{quote(_user, safe='')}:{quote(_password, safe='')}"
    f"@{_host}:{_port}/{quote(_vhost, safe='')}"
)

client_manager = socketio.AsyncAioPikaManager(_rabbitmq_url) if _rabbitmq_url else None


sio = socketio.AsyncServer(
    async_mode="asgi",
    client_manager=client_manager,
    cors_allowed_origins=cors_allowed_origins,
    ping_interval=25,
    ping_timeout=60,
)


def ticket_room(ticket_id: int) -> str:
    return f"ticket:{ticket_id}"


async def broadcast_ticket(ticket_id: int, event: str, data: dict[str, Any]) -> None:
    await sio.emit(event, data, room=ticket_room(ticket_id))


@sio.event
async def connect(sid: str, environ: dict[str, Any], auth: dict[str, Any] | None):
    loop = asyncio.get_running_loop()
    auth = auth or {}

    token = auth.get("token")
    ticket_id_raw = auth.get("ticketId")

    if not token:
        raise ConnectionRefusedError("missing token")

    try:
        user = await loop.run_in_executor(None, token_verifier.verify, token)
    except Exception:
        logger.warning("socketio.auth_failed sid=%s", sid)
        raise ConnectionRefusedError("token invalid or expired")

    try:
        ticket_id = int(ticket_id_raw)
    except Exception:
        logger.warning("socketio.invalid_ticket sid=%s user_id=%s", sid, user.sub)
        raise ConnectionRefusedError("invalid ticket id")

    def _check_access() -> None:
        with Session(engine) as session:
            get_ticket_or_403(ticket_id, session, user)

    try:
        await loop.run_in_executor(None, _check_access)
    except HTTPException:
        logger.warning("socketio.access_denied ticket_id=%s user_id=%s", ticket_id, user.sub)
        raise ConnectionRefusedError("access denied")

    await sio.save_session(sid, {"user": user, "ticket_id": ticket_id})
    await sio.enter_room(sid, ticket_room(ticket_id))
    logger.info("socketio.connected ticket_id=%s user_id=%s sid=%s", ticket_id, user.sub, sid)
    return True


@sio.event
async def disconnect(sid: str):
    logger.info("socketio.disconnected sid=%s", sid)


@sio.event
async def typing(sid: str, data: dict[str, Any]):
    session = await sio.get_session(sid)
    await sio.emit("typing", data, room=ticket_room(session["ticket_id"]))


@sio.event
async def read_receipt(sid: str, data: dict[str, Any]):
    session = await sio.get_session(sid)
    await sio.emit("read_receipt", data, room=ticket_room(session["ticket_id"]))