from handlers.base import EventHandler
from events.ticket_events import TicketStatusChangedEvent
from services.email_service import EmailService
from services.template_renderer import TemplateRenderer


class TicketStatusChangedHandler(EventHandler):

    def __init__(self):
        self.email_service = EmailService()
        self.renderer = TemplateRenderer()

    def can_handle(self, event) -> bool:
        return isinstance(event, TicketStatusChangedEvent)

    def handle(self, event: TicketStatusChangedEvent) -> None:
        html = self.renderer.render(
            "ticket_status_changed.html",
            {
                "ticket_id": event.ticket_id,
                "old_status": event.metadata.get("old_status"),
                "new_status": event.metadata.get("new_status"),
                "actor_name": event.actor.name,
            },
        )

        self.email_service.send(
            to=[event.actor.email],
            subject=f"Ticket #{event.ticket_id} atualizado",
            html=html,
        )
