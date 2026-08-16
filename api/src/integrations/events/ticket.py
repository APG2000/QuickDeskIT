from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
from src.Enums.TicketChangesEnum import TicketChangesEnum
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.Enums.RoleEnum import RoleEnum
from src.integrations.events.base import DomainEvent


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
    status: str | TicketStatusEnum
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

EVENT_CLASS_MAP = {
    TicketChangesEnum.TICKET_CREATED: TicketCreatedEvent,
    TicketChangesEnum.TICKET_ASSIGNED: TicketAssignedEvent,
    TicketChangesEnum.ASSIGNEE_CHANGED: TicketAssignedEvent,
    TicketChangesEnum.STATUS_CHANGED: TicketStatusChangedEvent,
    TicketChangesEnum.PRIORITY_CHANGED: TicketPriorityChangedEvent,
    TicketChangesEnum.TICKET_CLOSED: TicketClosedEvent,
    TicketChangesEnum.TICKET_REOPENED: TicketReopenedEvent,
}


def ticket_event(
    *,
    ticket_id: int,
    organization_id: int,
    actor_id: str,
    actor_name: str,
    actor_email: str,
    actor_role: str | RoleEnum,
    change_type: TicketChangesEnum,
    status: str | TicketStatusEnum,
    category_id: int,
    category_name: str,
    category_description: Optional[str],
    metadata: Optional[Dict[str, Any]] = None,
) -> TicketEventBase:
    
    event_class = EVENT_CLASS_MAP.get(change_type)
    if not event_class:
        raise ValueError(f"Unknown change_type: {change_type}")

    return event_class(
        aggregate_id=str(ticket_id),
        ticket_id=ticket_id,
        organization_id=organization_id,
        actor=TicketActor(
            id=actor_id,
            name=actor_name,
            email=actor_email,
            role=actor_role,
        ),
        status=status,
        category=TicketCategory(
            id=category_id,
            name=category_name,
            description=category_description,
        ),
        metadata=metadata or {},
    )