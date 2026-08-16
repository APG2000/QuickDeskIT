from sqlmodel import Field, SQLModel,Relationship
from datetime import datetime
from typing import Optional
from src.Enums.RoleEnum import RoleEnum
from uuid import UUID
from typing import List



class UserNotificationsSettings(SQLModel, table=True):
    userID: UUID = Field(primary_key=True)
    emailNotificationsEnabled: bool = True
    pushNotificationsEnabled: bool = True
    messageNotificationsEnabled: bool = True
    ticketUpdatesEnabled: bool = True
    
    
class UserNotificationsSettingsUpdate(SQLModel):
    emailNotificationsEnabled: Optional[bool] = None
    pushNotificationsEnabled: Optional[bool] = None
    messageNotificationsEnabled: Optional[bool] = None
    ticketUpdatesEnabled: Optional[bool] = None

class UserNotificationsSettingsResponse(SQLModel):
    userID: UUID
    emailNotificationsEnabled: bool
    pushNotificationsEnabled: bool
    messageNotificationsEnabled: bool
    ticketUpdatesEnabled: bool

class UserNotificationsSettingsCreate(SQLModel):
    userID: UUID
    emailNotificationsEnabled: bool = True
    pushNotificationsEnabled: bool = True
    messageNotificationsEnabled: bool = True
    ticketUpdatesEnabled: bool = True
    
    
