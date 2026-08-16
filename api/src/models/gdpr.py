from datetime import datetime, timezone
from typing import Optional
from sqlmodel import Field, SQLModel, Column, String


class GdprDeletionLog(SQLModel, table=True):
    __tablename__ = "gdprdeletionlog"

    id: Optional[int] = Field(default=None, primary_key=True)

    user_id: str = Field(index=True)

    requested_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
    executed_at: Optional[datetime] = None

    tickets_closed: int = Field(default=0)
    tickets_anonymized: int = Field(default=0)
    messages_anonymized: int = Field(default=0)
    attachments_deleted: int = Field(default=0)
    notifications_deleted: int = Field(default=0)

    status: str = Field(
        default="pending",
        sa_column=Column(String),
    )  # pending | completed | failed

    error_detail: Optional[str] = None


class GdprDeletionLogRead(SQLModel):
    id: int
    user_id: str
    requested_at: datetime
    executed_at: Optional[datetime]
    tickets_closed: int
    tickets_anonymized: int
    messages_anonymized: int
    attachments_deleted: int
    notifications_deleted: int
    status: str
    error_detail: Optional[str]