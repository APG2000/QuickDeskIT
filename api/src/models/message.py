from datetime import datetime, timezone
from typing import Optional, List
from pydantic import BaseModel, Field, field_validator, model_validator
from pydantic.functional_validators import BeforeValidator
from typing_extensions import Annotated

from src.Enums.RoleEnum import RoleEnum

PyObjectId = Annotated[str, BeforeValidator(str)]

MAX_MESSAGE_LENGTH = 2000
MAX_MESSAGE_LINES = 20


class MessageAttachment(BaseModel):
    fileKey: str
    fileName: str
    mimeType: str
    size: int


class Message(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    ticketID: int
    senderID: str
    senderName: str
    senderRole: RoleEnum
    content: str
    attachments: List[MessageAttachment] = Field(default_factory=list)
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    readAt: Optional[datetime] = None

    class Config:
        populate_by_name = True


class MessageCreate(BaseModel):
    ticketID: int
    content: str = ""
    attachments: List[MessageAttachment] = []

    @field_validator("content")
    @classmethod
    def normalize_content(cls, value: str) -> str:
        if value is None:
            return ""
        return value.strip()

    @model_validator(mode="after")
    def validate_message_payload(self):
        has_content = bool(self.content)
        has_attachments = bool(self.attachments)

        if not has_content and not has_attachments:
            raise ValueError("Message must contain text or at least one attachment")

        if has_content:
            if len(self.content) > MAX_MESSAGE_LENGTH:
                raise ValueError(f"Message cannot exceed {MAX_MESSAGE_LENGTH} characters")

            line_count = len(self.content.splitlines())
            if line_count > MAX_MESSAGE_LINES:
                raise ValueError(f"Message cannot exceed {MAX_MESSAGE_LINES} lines")

        return self


class MessageRead(BaseModel):
    id: PyObjectId = Field(alias="_id")
    ticketID: int
    senderID: str
    senderName: str
    senderRole: RoleEnum
    content: str
    attachments: List[MessageAttachment] = Field(default_factory=list)
    createdAt: datetime
    readAt: Optional[datetime] = None

    class Config:
        populate_by_name = True


class MessageCreateMultipartDTO(BaseModel):
    ticketID: int
    content: str = ""

    @field_validator("content")
    @classmethod
    def normalize_content(cls, value: str) -> str:
        if value is None:
            return ""
        return value.strip()

    @field_validator("content")
    @classmethod
    def validate_content_limits_only_when_present(cls, value: str) -> str:
        if not value:
            return value

        if len(value) > MAX_MESSAGE_LENGTH:
            raise ValueError(f"Message cannot exceed {MAX_MESSAGE_LENGTH} characters")

        line_count = len(value.splitlines())
        if line_count > MAX_MESSAGE_LINES:
            raise ValueError(f"Message cannot exceed {MAX_MESSAGE_LINES} lines")

        return value