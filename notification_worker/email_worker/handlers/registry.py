from handlers.ticket_created import TicketCreatedHandler
from handlers.ticket_assigned import TicketAssignedHandler
from handlers.ticket_status_changed import TicketStatusChangedHandler
from handlers.ticket_priority_changed import TicketPriorityChangedHandler
from handlers.ticket_closed import TicketClosedHandler
from handlers.ticket_reopened import TicketReopenedHandler
from handlers.message_sent import MessageSentHandler


HANDLERS = [
    TicketCreatedHandler(),
    TicketAssignedHandler(),
    TicketStatusChangedHandler(),
    TicketPriorityChangedHandler(),
    TicketClosedHandler(),
    TicketReopenedHandler(),
    MessageSentHandler(),
]
