import logging
import asyncio
import json
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlmodel import Session
from src.models.PushNotification import PushNotificationResponse
from src.services.PushNotificationService import PushNotificationService
from src.core.deps import SessionDep, AnyRoleRequired
from src.core.security import TokenPayload
from src.core.db import engine
from src.integrations.sse.notification_stream import notification_stream_manager

logger = logging.getLogger(__name__)
router = APIRouter()
pushNotificationService = PushNotificationService()


@router.get(
    "/stream",
    response_class=StreamingResponse,
)
async def stream_notifications(
    request: Request,
    current_user: TokenPayload = AnyRoleRequired,
    last_event_id: Annotated[int | None, Header(alias="Last-Event-ID")] = None,
):
    async def event_generator():
        queue = notification_stream_manager.subscribe(current_user.sub)
        delivered_ids: set[int] = set()

        try:
            with Session(engine) as session:
                backlog = pushNotificationService.get_notifications_since(
                    session=session,
                    user_id=current_user.sub,
                    last_event_id=last_event_id,
                )

            for notification in backlog:
                delivered_ids.add(notification.id)
                payload = notification.model_dump(mode="json")
                yield (
                    f"id: {notification.id}\n"
                    f"event: {notification.type or 'notification'}\n"
                    f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
                )

            while True:
                if await request.is_disconnected():
                    break

                try:
                    notification = await asyncio.wait_for(queue.get(), timeout=15)
                except TimeoutError:
                    yield ": keep-alive\n\n"
                    continue

                if notification.id in delivered_ids:
                    continue

                delivered_ids.add(notification.id)
                payload = notification.model_dump(mode="json")
                yield (
                    f"id: {notification.id}\n"
                    f"event: {notification.type or 'notification'}\n"
                    f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
                )
        finally:
            notification_stream_manager.unsubscribe(current_user.sub, queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@router.get(
    "/my/unread-count",
)
def get_unread_count(session: SessionDep, current_user: TokenPayload = AnyRoleRequired):
    try:
        count = pushNotificationService.get_unread_count(session=session, user_id=current_user.sub)
        return {"count": count}
    except Exception:
        logger.exception("notification.unread_count_error user_id=%s", current_user.sub)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving unread count.",
        )


@router.get(
    "/my",
    response_model=list[PushNotificationResponse],
)
def get_my_notifications(session: SessionDep, current_user: TokenPayload = AnyRoleRequired):
    try:
        return pushNotificationService.get_notifications_by_user(session=session, user_id=current_user.sub)
    except Exception:
        logger.exception("notification.list_error user_id=%s", current_user.sub)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving notifications.",
        )


@router.put(
    "/read-all",
)
def mark_all_as_read(session: SessionDep, current_user: TokenPayload = AnyRoleRequired):
    try:
        count = pushNotificationService.mark_all_as_read(session=session, user_id=current_user.sub)
        logger.info("notification.read_all user_id=%s count=%s", current_user.sub, count,
                    extra={"event": "notification.read_all"})
        return {"marked_read": count}
    except Exception:
        logger.exception("notification.read_all_error user_id=%s", current_user.sub)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while marking all notifications as read.",
        )


@router.put(
    "/read/{notification_id}",
    response_model=PushNotificationResponse,
)
def mark_as_read(session: SessionDep, notification_id: int, current_user: TokenPayload = AnyRoleRequired):
    try:
        notification = pushNotificationService.mark_as_read(
            session=session, notification_id=notification_id, user_id=current_user.sub
        )
        if not notification:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notification not found.",
            )
        logger.info("notification.read notification_id=%s", notification_id,
                    extra={"event": "notification.read", "notification_id": notification_id})
        return notification
    except HTTPException:
        raise
    except Exception:
        logger.exception("notification.read_error notification_id=%s", notification_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while marking notification as read.",
        )


@router.delete(
    "/{notification_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_notification(session: SessionDep, notification_id: int, current_user: TokenPayload = AnyRoleRequired):
    try:
        deleted = pushNotificationService.delete_notification(
            session=session, notification_id=notification_id, user_id=current_user.sub
        )
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notification not found.",
            )
        logger.info("notification.deleted notification_id=%s", notification_id,
                    extra={"event": "notification.deleted", "notification_id": notification_id})
        return None
    except HTTPException:
        raise
    except Exception:
        logger.exception("notification.delete_error notification_id=%s", notification_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting notification.",
        )


@router.delete(
    "/my/delete-all",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_all_notifications(session: SessionDep, current_user: TokenPayload = AnyRoleRequired):
    try:
        count = pushNotificationService.delete_all_notifications(session=session, user_id=current_user.sub)
        logger.info("notification.delete_all user_id=%s count=%s", current_user.sub, count,
                    extra={"event": "notification.delete_all"})
        return None
    except Exception:
        logger.exception("notification.delete_all_error user_id=%s", current_user.sub)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting notifications.",
        )