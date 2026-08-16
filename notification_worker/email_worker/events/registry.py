from events.ticket_events import (
    TicketCreatedEvent,
    TicketAssignedEvent,
    TicketStatusChangedEvent,
    TicketPriorityChangedEvent,
    TicketClosedEvent,
    TicketReopenedEvent,
)
from events.message_events import MessageSentEvent

EVENT_CLASSES = {
    "ticket.created": TicketCreatedEvent,
    "ticket.assigned": TicketAssignedEvent,
    "ticket.status_changed": TicketStatusChangedEvent,
    "ticket.priority_changed": TicketPriorityChangedEvent,
    "ticket.closed": TicketClosedEvent,
    "ticket.reopened": TicketReopenedEvent,
    "message.sent": MessageSentEvent,
}