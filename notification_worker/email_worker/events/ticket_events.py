from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
from events.RoleEnum import RoleEnum
from events.base import DomainEvent
from events.TicketStatusEnum import TicketStatusEnum



class TicketActor(BaseModel):
    id: str
    name: str
    email: str
    role: str | RoleEnum


class TicketCategory(BaseModel):
    id: int
    name: str
    description: Optional[str] = None



class TicketEventBase(DomainEvent):
    aggregate_type: str = "ticket"

    ticket_id: int
    organization_id: int

    actor: TicketActor
    status: str |TicketStatusEnum
    category: TicketCategory

    metadata: Dict[str, Any] = Field(default_factory=dict)


# ======================
# CONCRETE EVENTS
# ======================

class TicketCreatedEvent(TicketEventBase):
    event_type: str = "ticket.created"


class TicketStatusChangedEvent(TicketEventBase):
    event_type: str = "ticket.status_changed"


class TicketPriorityChangedEvent(TicketEventBase):
    event_type: str = "ticket.priority_changed"


class TicketAssignedEvent(TicketEventBase):
    event_type: str = "ticket.assigned"


class TicketClosedEvent(TicketEventBase):
    event_type: str = "ticket.closed"


class TicketReopenedEvent(TicketEventBase):
    event_type: str = "ticket.reopened"



