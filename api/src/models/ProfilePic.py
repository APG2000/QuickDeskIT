from datetime import datetime, timezone
from pydantic import BaseModel, Field


class ProfilePic(BaseModel):
    fileKey: str
    fileName: str
    mimeType: str
    size: int
    userID: str
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    
