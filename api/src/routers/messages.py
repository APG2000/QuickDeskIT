import logging
from typing import List, Optional

from fastapi import APIRouter, HTTPException, Depends, Form, File, UploadFile, status
from fastapi.responses import StreamingResponse
from pydantic import ValidationError

from src.core.deps import get_mongo_db, SessionDep
from src.core.security import TokenPayload
from src.core.deps import (
    AnyRoleRequired,
    OrgAdminRequired,
    get_ticket_or_403,
)
from src.services.messageService import MessageService
from src.models.message import MessageRead, MessageCreateMultipartDTO, MessageCreate
from src.services.minioService import MinioService

logger = logging.getLogger(__name__)
router = APIRouter()


async def get_services(db=Depends(get_mongo_db)) -> MessageService:
    return MessageService(db)


def extract_validation_message(exc: ValidationError) -> str:
    errors = exc.errors()
    if not errors:
        return "Invalid payload"
    message = errors[0].get("msg", "Invalid payload")
    if message.startswith("Value error, "):
        message = message.removeprefix("Value error, ")
    return message


@router.post("/send", response_model=MessageRead, status_code=status.HTTP_201_CREATED)
async def send_message(
    session: SessionDep,
    user: TokenPayload = AnyRoleRequired,
    payload: str = Form(...),
    files: Optional[List[UploadFile]] = File(default=None),
    service: MessageService = Depends(get_services),
):
    valid_files = [f for f in (files or []) if getattr(f, "filename", None)]

    try:
        if valid_files:
            message_data = MessageCreateMultipartDTO.model_validate_json(payload)
        else:
            message_data = MessageCreate.model_validate_json(payload)
    except ValidationError as e:
        first_error = e.errors()[0]
        error_message = first_error.get("msg", "Invalid payload")
        if error_message.startswith("Value error, "):
            error_message = error_message.removeprefix("Value error, ")
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=error_message,
        )
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON payload",
        )

    get_ticket_or_403(message_data.ticketID, session, user)

    try:
        if not valid_files:
            result = await service.create_message(message_data , user)
        else:
            result = await service.create_message_with_files(data=message_data, files=valid_files,user=user)
        logger.info(
            "message.sent ticket_id=%s sender_id=%s",
            message_data.ticketID, user.username,
            extra={"event": "message.sent", "ticket_id": message_data.ticketID},
        )

        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("message.send_error ticket_id=%s", message_data.ticketID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while sending message.",
        )


@router.get("/ticket/{ticket_id}", response_model=List[MessageRead])
async def get_ticket_messages(
    ticket_id: int,
    session: SessionDep,
    user: TokenPayload = AnyRoleRequired,
    limit: int = 500,
    skip: int = 0,
    service: MessageService = Depends(get_services),
):
    get_ticket_or_403(ticket_id, session, user)
    try:
        return await service.get_messages_by_ticket(ticket_id, limit, skip)
    except Exception:
        logger.exception("message.list_error ticket_id=%s", ticket_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving messages.",
        )


@router.get("/{message_id}", response_model=MessageRead, dependencies=[OrgAdminRequired])
async def get_message(message_id: str, service: MessageService = Depends(get_services)):
    try:
        message = await service.get_message(message_id)
        if not message:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
        return message
    except HTTPException:
        raise
    except Exception:
        logger.exception("message.get_error message_id=%s", message_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving message.",
        )


@router.patch("/{message_id}/read", dependencies=[AnyRoleRequired])
async def mark_message_read(message_id: str, service: MessageService = Depends(get_services)):
    try:
        success = await service.mark_as_read(message_id)
        if not success:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
        logger.info(
            "message.read message_id=%s",
            message_id,
            extra={"event": "message.read"},
        )
        return {"success": True}
    except HTTPException:
        raise
    except Exception:
        logger.exception("message.mark_read_error message_id=%s", message_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while marking message as read.",
        )


@router.patch("/ticket/{ticket_id}/read-all")
async def mark_all_read(
    ticket_id: int,
    reader_id: str,
    session: SessionDep,
    user: TokenPayload = AnyRoleRequired,
    service: MessageService = Depends(get_services),
):
    if str(reader_id) != str(user.sub):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: reader_id does not match authenticated user.",
        )
    get_ticket_or_403(ticket_id, session, user)
    try:
        count = await service.mark_all_as_read(ticket_id, reader_id)
        logger.info(
            "message.all_read ticket_id=%s reader_id=%s count=%s",
            ticket_id, reader_id, count,
            extra={"event": "message.all_read", "ticket_id": ticket_id},
        )
        return {"marked_read": count}
    except HTTPException:
        raise
    except Exception:
        logger.exception("message.mark_all_read_error ticket_id=%s", ticket_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while marking messages as read.",
        )


@router.get("/ticket/{ticket_id}/unread-count")
async def get_unread_count(
    ticket_id: int,
    user_id: str,
    session: SessionDep,
    user: TokenPayload = AnyRoleRequired,
    service: MessageService = Depends(get_services),
):
    if str(user_id) != str(user.sub):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: user_id does not match authenticated user.",
        )
    get_ticket_or_403(ticket_id, session, user)
    try:
        count = await service.get_unread_count(ticket_id, user_id)
        return {"unread_count": count}
    except Exception:
        logger.exception("message.unread_count_error ticket_id=%s", ticket_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving unread count.",
        )


@router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[OrgAdminRequired])
async def delete_message(message_id: str, service: MessageService = Depends(get_services)):
    try:
        success = await service.delete_message(message_id)
        if not success:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
        logger.info(
            "message.deleted message_id=%s",
            message_id,
            extra={"event": "message.deleted"},
        )
        return None
    except HTTPException:
        raise
    except Exception:
        logger.exception("message.delete_error message_id=%s", message_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting message.",
        )


@router.get("/files/{file_key:path}", dependencies=[AnyRoleRequired])
async def download_message_file(file_key: str):
    minio = MinioService()
    try:
        stat = minio.get_file_info(file_key)
        file_stream = minio.get_file_stream(file_key)
        return StreamingResponse(
            file_stream,
            media_type=stat.content_type or "application/octet-stream",
            headers={
                "Content-Disposition": f"inline; filename={file_key.split('/')[-1]}",
                "Content-Length": str(stat.size),
            },
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("message.file_download_error file_key=%s", file_key)
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
