from datetime import datetime
from handlers.base import EventHandler
from events.ticket_events import TicketAssignedEvent
from services.email_service import EmailService
from services.template_renderer import TemplateRenderer
from settings import settings


class TicketAssignedHandler(EventHandler):

    def __init__(self):
        self.email_service = EmailService()
        self.renderer = TemplateRenderer()

    def can_handle(self, event) -> bool:
        return isinstance(event, TicketAssignedEvent)

    def handle(self, event: TicketAssignedEvent) -> None:
        html = self.renderer.render(
            "ticket_assigned.html",
            {
                "ticket_id": event.ticket_id,
                "assignee_name": event.actor.name,
                "category_name": event.category.name,
                "status": event.status,
                "created_at": datetime.fromisoformat(event.metadata.get("created_at")).strftime("%d/%m/%Y %H:%M") if event.metadata else None,
                "actor_name": event.metadata.get("assigner_name") if event.metadata else None,
                "description": event.category.description,
                "requester_name": event.metadata.get("requester_name") if event.metadata else None,
                "priority": event.metadata.get("priority") if event.metadata else None,
                "ticket_url": f"{settings.QUICKDESK_DOMAIN_URL}/staff/tickets/{event.ticket_id}",
            },
        )

        self.email_service.send(
            to=[event.actor.email],
            subject=f"Ticket #{event.ticket_id} assigned to you",
            html=html,
        )
        
        if event.metadata.get("first_assignment"):
            # Send email to requester on first assignment
            requester_html = self.renderer.render(
                "ticket_assigned_requester.html",
                {
                    "ticket_id": event.ticket_id,
                    "assignee_name": event.actor.name,
                    "category_name": event.category.name,
                    "status": event.status,
                    "created_at": datetime.fromisoformat(event.metadata.get("created_at")).strftime("%d/%m/%Y %H:%M") if event.metadata else None,
                    "actor_name": event.metadata.get("assigner_name") if event.metadata else None,
                    "description": event.category.description,
                    "priority": event.metadata.get("priority") if event.metadata else None,
                    "ticket_url": f"{settings.QUICKDESK_DOMAIN_URL}/tickets/{event.ticket_id}",
                    "assigned_at": datetime.now().strftime("%d/%m/%Y %H:%M"),
                    "requester_name": event.metadata.get("requester_name") if event.metadata else None,
                },
            )

            self.email_service.send(
                to=[event.metadata.get("requester_email")],
                subject=f"Your ticket #{event.ticket_id} has been assigned to an agent",
                html=requester_html,
            )
        
