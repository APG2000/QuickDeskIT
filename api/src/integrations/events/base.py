from datetime import datetime, timezone
from pydantic import BaseModel, Field


class DomainEvent(BaseModel):
    event_type: str = Field(..., description="Event name")
    occurred_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    aggregate_type: str = Field(..., description="Domain aggregate type")
    aggregate_id: str = Field(..., description="Aggregate identifier")