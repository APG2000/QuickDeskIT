from datetime import datetime
from pydantic import BaseModel, Field


class DomainEvent(BaseModel):
    event_type: str = Field(..., description="Event name")
    occurred_at: datetime = Field(..., description="UTC timestamp")
    aggregate_type: str = Field(..., description="Domain aggregate type")
    aggregate_id: str = Field(..., description="Aggregate identifier")
