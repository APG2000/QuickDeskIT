from datetime import datetime
from handlers.base import EventHandler
from events.ticket_events import TicketPriorityChangedEvent
from services.email_service import EmailService
from services.template_renderer import TemplateRenderer
from settings import settings


class TicketPriorityChangedHandler(EventHandler):

    def __init__(self):
        self.email_service = EmailService()
        self.renderer = TemplateRenderer()

    def can_handle(self, event) -> bool:
        return isinstance(event, TicketPriorityChangedEvent)

    def handle(self, event: TicketPriorityChangedEvent) -> None:
        html = self.renderer.render(
            "ticket_priority_changed.html",
            {
                "ticket_id": event.ticket_id,
                "actor_name": event.actor.name,
                "old_priority": event.metadata.get("old_priority"),
                "new_priority": event.metadata.get("new_priority"),
                "category_name": event.category.name,
                "status": event.status,
                "changed_at": datetime.fromisoformat(event.metadata.get("changed_at")).strftime("%d/%m/%Y %H:%M") if event.metadata else None,
                "ticket_url": f"{settings.QUICKDESK_DOMAIN_URL}/staff/tickets/{event.ticket_id}",
                "user_name": event.metadata.get("user_name") if event.metadata else None,
                "user_email": event.metadata.get("user_email") if event.metadata else None,
            },
        )

        self.email_service.send(
            to=[event.metadata.get("user_email") if event.metadata else None],
            subject=f"Ticket #{event.ticket_id} Priority Changed",
            html=html,
        )
