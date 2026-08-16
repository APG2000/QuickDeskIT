from typing import Optional
from pydantic import BaseModel
from datetime import datetime
from events.base import DomainEvent
from events.RoleEnum import RoleEnum

MAX_PREVIEW_LENGTH = 160


class MessageSender(BaseModel):
    id: str
    name: str
    email: str
    role: Optional[str] | RoleEnum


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
    recipient: MessageRecipient  # NOVO

    content_preview: str
    has_attachments: bool
    sent_at: datetime | str