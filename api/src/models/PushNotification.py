from datetime import datetime
from typing import Optional
from sqlmodel import Field, SQLModel


class PushNotification(SQLModel, table=True):
    __tablename__ = "pushnotification"
    id: Optional[int] = Field(default=None, primary_key=True)
    userID: str
    title: str
    message: str
    isRead: bool = Field(default=False)
    type: Optional[str] = None
    createdAt: datetime = Field(default_factory=datetime.utcnow)
    ticketID: int = Field(foreign_key="ticketbase.id")


class PushNotificationCreate(SQLModel):
    userID: str
    title: str
    message: str
    type: Optional[str] = None
    ticketID: int


class PushNotificationResponse(SQLModel):
    id: int
    userID: str
    title: str
    message: str
    isRead: bool
    ticketID: int
    type: Optional[str] = None
    createdAt: datetime
