from datetime import datetime
from handlers.base import EventHandler
from events.ticket_events import TicketReopenedEvent
from services.email_service import EmailService
from services.template_renderer import TemplateRenderer
from settings import settings


class TicketReopenedHandler(EventHandler):

    def __init__(self):
        self.email_service = EmailService()
        self.renderer = TemplateRenderer()

    def can_handle(self, event) -> bool:
        return isinstance(event, TicketReopenedEvent)

    def handle(self, event: TicketReopenedEvent) -> None:
        html = self.renderer.render(
            "ticket_reopened.html",
            {
                "ticket_id": event.ticket_id,
                "actor_name": event.metadata.get("user_name") if event.metadata else None,
                "category_name": event.category.name,
                "status": event.status,
                "old_status": event.metadata.get("old_status"),
                "reopened_at": datetime.fromisoformat(event.metadata.get("reopened_at")).strftime("%d/%m/%Y %H:%M") if event.metadata else None,
                "ticket_url": f"{settings.QUICKDESK_DOMAIN_URL}/tickets/{event.ticket_id}",
            },
        )

        self.email_service.send(
            to=[event.metadata.get("user_email") if event.metadata else None],
            subject=f"Ticket #{event.ticket_id} reopened",
            html=html,
        )
