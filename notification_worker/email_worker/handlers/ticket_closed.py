from handlers.base import EventHandler
from events.ticket_events import TicketClosedEvent
from services.email_service import EmailService
from services.template_renderer import TemplateRenderer
from settings import settings
from datetime import datetime
class TicketClosedHandler(EventHandler):

    def __init__(self):
        self.email_service = EmailService()
        self.renderer = TemplateRenderer()

    def can_handle(self, event) -> bool:
        return isinstance(event, TicketClosedEvent)

    @staticmethod
    def format_resolution_time(seconds: int) -> str:
        if seconds is None:
            return "N/A"

        hours = int(seconds) // 3600
        minutes = (int(seconds) % 3600) // 60
        secs = int(seconds) % 60

        if hours > 0:
            return f"{hours}h {minutes}m"
        if minutes > 0:
            return f"{minutes}m {secs}s"
        return f"{secs}s"

    def handle(self, event: TicketClosedEvent) -> None:
        resolution_time_seconds = event.metadata.get("resolution_time")

        html = self.renderer.render(
            "ticket_closed.html",
            {
                "ticket_id": event.ticket_id,
                "recipient_name": event.metadata.get("user_name") if event.metadata else None,
                "category_name": event.category.name,
                "status": event.status,
                "resolver_name": event.actor.name,
                "resolved_at":  datetime.fromisoformat(event.metadata.get("closed_at")).strftime("%d/%m/%Y %H:%M") if event.metadata else None,
                "ticket_url": f"{settings.QUICKDESK_DOMAIN_URL}/tickets/{event.ticket_id}",
                "resolution_time": self.format_resolution_time(resolution_time_seconds),
            },
        )

        self.email_service.send(
            to=[event.metadata.get("user_email") if event.metadata else None],
            subject=f"Ticket #{event.ticket_id} closed",
            html=html,
        )

