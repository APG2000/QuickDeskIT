from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from src.integrations.events.base import DomainEvent

MAX_PREVIEW_LENGTH = 160


class MessageSender(BaseModel):
    id: str
    name: str
    email: str
    role: Optional[str] = None


class MessageRecipient(BaseModel):
    id: str
    name: str
    email: str


class MessageSentEvent(DomainEvent):
    event_type: str = "message.sent"
    aggregate_type: str = "ticket"

    message_id: str
    ticket_id: int

    sender: MessageSender
    recipient: MessageRecipient

    content_preview: str
    has_attachments: bool
    sent_at: datetime


def message_sent_event(
    *,
    ticket_id: int,
    message_id: str,
    sender_id: str,
    sender_name: str,
    sender_email: Optional[str],
    sender_role: Optional[str],
    recipient_id: str,
    recipient_name: str,
    recipient_email: str,
    content: str,
    has_attachments: bool,
    sent_at: datetime,
) -> MessageSentEvent:

    preview = content.strip().replace("\n", " ")
    preview = preview[:MAX_PREVIEW_LENGTH]

    return MessageSentEvent(
        aggregate_id=str(ticket_id),
        message_id=message_id,
        ticket_id=ticket_id,
        sender=MessageSender(
            id=sender_id,
            name=sender_name,
            email=sender_email,
            role=sender_role,
        ),
        recipient=MessageRecipient(
            id=recipient_id,
            name=recipient_name,
            email=recipient_email,
        ),
        content_preview=preview,
        has_attachments=has_attachments,
        sent_at=sent_at,
    )