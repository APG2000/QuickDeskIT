from handlers.base import EventHandler
from events.ticket_events import TicketCreatedEvent
from services.email_service import EmailService
from services.template_renderer import TemplateRenderer
from datetime import datetime
from settings import settings



class TicketCreatedHandler(EventHandler):

    def __init__(self):
        self.email_service = EmailService()
        self.renderer = TemplateRenderer()

    def can_handle(self, event) -> bool:
        return isinstance(event, TicketCreatedEvent)

    def handle(self, event: TicketCreatedEvent) -> None:
        html = self.renderer.render(
            "ticket_created.html",
            {
                "ticket_id": event.ticket_id,
                "category_name": event.category.name,
                "description": event.category.description,
                "actor_name": event.actor.name,
                "status": event.status,
                "created_at": datetime.fromisoformat(event.metadata.get("created_at")).strftime("%d/%m/%Y %H:%M") if event.metadata else None,
                "ticket_url": f"{settings.QUICKDESK_DOMAIN_URL}/tickets/{event.ticket_id}"
            },
        )

        self.email_service.send(
            to=[event.actor.email],
            subject=f"Ticket #{event.ticket_id} created",
            html=html,
        )
