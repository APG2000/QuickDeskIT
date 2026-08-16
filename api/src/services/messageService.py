import asyncio
from datetime import datetime, timezone
from typing import List, Optional
from src.core.security import TokenPayload
from bson import ObjectId
from fastapi import UploadFile, HTTPException,status
from sqlmodel import Session
import logging
from src.models.message import Message, MessageCreate, MessageRead, MessageAttachment, MessageCreateMultipartDTO
from src.models.Ticket import TicketBase
from src.services.minioService import MinioService
from src.utils import validate_file_type

from src.integrations.rabbitmq.publisher import EventPublisher
from src.integrations.events.message import message_sent_event
from src.core.socketio_manager import broadcast_ticket
from src.services.userService import UserService
from src.Enums.RoleEnum import RoleEnum
from src.core.db import engine
from src.Enums.TicketStatusEnum import TicketStatusEnum


logger = logging.getLogger(__name__)
event_publisher = EventPublisher()



class MessageService:

    def __init__(self, db):
        self.messages = db["messages"]
        self.minio = MinioService()
        self.user_service = UserService()

    def _get_ticket(self, ticket_id: int) -> Optional[TicketBase]:
        """Busca ticket criando session internamente"""
        with Session(engine) as session:
            return session.get(TicketBase, ticket_id)

    def _validate_ticket_allows_messages(self, ticket_id: int) -> TicketBase:
        ticket = self._get_ticket(ticket_id)

        if not ticket:
            raise HTTPException(status_code=404, detail="Ticket not found")
        if ticket.ticketStatus == TicketStatusEnum.CLOSED:
            raise HTTPException(
                status_code=403,
                detail="This ticket is closed and does not accept new messages"
            )

        return ticket

    @staticmethod
    def _resolve_sender_role(user: TokenPayload) -> RoleEnum:
        for role in (RoleEnum.ORG_ADMIN, RoleEnum.ORG_WORKER, RoleEnum.USER):
            if role in user.roles:
                return role
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not have a valid role to send messages"
        )

    @staticmethod
    def _resolve_sender_from_token(user: TokenPayload) -> tuple[str, str, str]:
        sender_name = user.username
        sender_email = user.email
        sender_role = MessageService._resolve_sender_role(user).value
        return sender_name, sender_email, sender_role

    @staticmethod
    def _build_message_document(data: MessageCreate, user: TokenPayload) -> Message:
        try:
            sender_name, _, sender_role = MessageService._resolve_sender_from_token(user)
            message = Message(
                ticketID=data.ticketID,
                senderID=str(user.sub),
                senderName=sender_name,
                senderRole=RoleEnum(sender_role),
                content=data.content,
                attachments=data.attachments,
            )
        except Exception as e:
            logger.exception("message.build_error ticket_id=%s sender_id=%s error=%s", data.ticketID, user.sub, str(e))
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Internal server error while building message document",
            )
        return message
        
    async def create_message(self, data: MessageCreate, user: TokenPayload) -> MessageRead:
        self._validate_ticket_allows_messages(data.ticketID)
        data.content = self._validate_message_payload(data.content, data.attachments)

        message = self._build_message_document(data, user)
        result = await self.messages.insert_one(
            message.model_dump(by_alias=True, exclude_none=True)
        )
        message.id = str(result.inserted_id)

        sender_name, sender_email, sender_role = self._resolve_sender_from_token(user)

        recipient_id = None
        recipient_email = None
        recipient_name = None

        ticket = self._get_ticket(message.ticketID)

        if ticket:
            if message.senderRole == RoleEnum.USER:
                if ticket.assignedTo:
                    recipient_user = self.user_service.get_user_from_keycloak(user_id=str(ticket.assignedTo))
                    if recipient_user:
                        recipient_id = str(ticket.assignedTo)
                        recipient_email = recipient_user.email
                        recipient_name = f"{recipient_user.firstName} {recipient_user.lastName}"
            else:
                recipient_user = self.user_service.get_user_from_keycloak(user_id=str(ticket.userID))
                if recipient_user:
                    recipient_id = str(ticket.userID)
                    recipient_email = recipient_user.email
                    recipient_name = f"{recipient_user.firstName} {recipient_user.lastName}"

        if recipient_email:
            event = message_sent_event(
                ticket_id=message.ticketID,
                message_id=message.id,
                sender_id=str(message.senderID),
                sender_name=sender_name,
                sender_email=sender_email,
                sender_role=sender_role,
                recipient_id=recipient_id,
                recipient_name=recipient_name,
                recipient_email=recipient_email,
                content=message.content,
                has_attachments=bool(message.attachments),
                sent_at=message.createdAt,
            )
            asyncio.create_task(event_publisher.publish(event))
        else:
            logger.warning("message.no_recipient ticket_id=%s", message.ticketID)

        await broadcast_ticket(
            message.ticketID,
            "new_message",
            message.model_dump(mode="json", by_alias=True),
        )

        return MessageRead(**message.model_dump(by_alias=True, exclude_unset=False))

    async def create_message_with_files(self, data: MessageCreateMultipartDTO, files: List[UploadFile], user: TokenPayload) -> MessageRead:
        if not data:
            raise HTTPException(status_code=400, detail="Invalid message payload")

        self._validate_ticket_allows_messages(data.ticketID)

        attachments: List[MessageAttachment] = []

        for upload in files or []:
            if not upload or not upload.filename:
                continue

            validate_file_type(upload)

            content = await upload.read()
            size = len(content)

            if size == 0:
                logger.debug("message.skip_empty_file")
                continue

            object_name = self.minio.upload_form_file(
                content=content,
                filename=upload.filename,
                folder=f"tickets/{data.ticketID}/messages",
                content_type=upload.content_type,
            )
            logger.debug("message.file_uploaded filename=%s object_name=%s", upload.filename, object_name)

            attachments.append(
                MessageAttachment(
                    fileKey=object_name,
                    fileName=upload.filename,
                    mimeType=upload.content_type,
                    size=size,
                )
            )

        message_data = MessageCreate(
            ticketID=data.ticketID,
            content=data.content,
            attachments=attachments,
        )

        return await self.create_message(message_data, user)


    async def get_messages_by_ticket(self, ticket_id: int, limit: int = 50, skip: int = 0) -> List[MessageRead]:
        cursor = self.messages.find({"ticketID": ticket_id}).sort("createdAt", 1).skip(skip).limit(limit)
        return [MessageRead(**doc) async for doc in cursor]

    async def get_message(self, message_id: str) -> Optional[MessageRead]:
        doc = await self.messages.find_one({"_id": ObjectId(message_id)})
        return MessageRead(**doc) if doc else None

    async def mark_as_read(self, message_id: str) -> bool:
        result = await self.messages.update_one(
            {"_id": ObjectId(message_id)},
            {"$set": {"readAt": datetime.now(timezone.utc)}}
        )
        return result.modified_count > 0

    async def mark_all_as_read(self, ticket_id: int, reader_id: str) -> int:
        result = await self.messages.update_many(
            {"ticketID": ticket_id, "senderID": {"$ne": reader_id}, "readAt": None},
            {"$set": {"readAt": datetime.now(timezone.utc)}}
        )
        return result.modified_count

    async def get_unread_count(self, ticket_id: int, user_id: str) -> int:
        return await self.messages.count_documents(
            {"ticketID": ticket_id, "senderID": {"$ne": user_id}, "readAt": None}
        )

    async def delete_message(self, message_id: str) -> bool:
        message = await self.get_message(message_id)
        if not message:
            return False

        for attachment in message.attachments:
            try:
                self.minio.delete_file(attachment.fileKey)
            except Exception:
                pass

        result = await self.messages.delete_one({"_id": ObjectId(message_id)})
        return result.deleted_count > 0
    
    def _validate_message_payload(self, content: str, attachments: Optional[List[MessageAttachment]] = None) -> str:
        cleaned_content = (content or "").strip()
        attachments = attachments or []

        has_content = bool(cleaned_content)
        has_attachments = bool(attachments)

        if not has_content and not has_attachments:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Message must contain text or at least one attachment"
            )

        if has_content:
            if len(cleaned_content) > 2000:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Message cannot exceed 2000 characters"
                )

            line_count = len(cleaned_content.splitlines())
            if line_count > 20:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Message cannot exceed 20 lines"
                )

        return cleaned_content