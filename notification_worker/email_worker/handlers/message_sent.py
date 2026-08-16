from handlers.base import EventHandler
from events.message_events import MessageSentEvent
from services.email_service import EmailService
from services.template_renderer import TemplateRenderer
from datetime import datetime
from settings import settings
from events.RoleEnum import RoleEnum


class MessageSentHandler(EventHandler):

    def __init__(self):
        self.email_service = EmailService()
        self.renderer = TemplateRenderer()

    def can_handle(self, event) -> bool:
        return isinstance(event, MessageSentEvent)

    def handle(self, event: MessageSentEvent) -> None:
        # Formatar data
        if isinstance(event.sent_at, str):
            sent_at = datetime.fromisoformat(event.sent_at).strftime("%d/%m/%Y %H:%M")
        else:
            sent_at = event.sent_at.strftime("%d/%m/%Y %H:%M") if event.sent_at else ""

        html = self.renderer.render(
            "ticket_new_message.html",
            {
                "ticket_id": event.ticket_id,
                "sender_name": event.sender.name,
                "sender_role": event.sender.role,
                "recipient_name": event.recipient.name,  
                "message_content": event.content_preview,
                "has_attachments": event.has_attachments,
                "attachment_count":  1 if event.has_attachments else 0,
                "sent_at": sent_at,
                "ticket_url": f"{settings.QUICKDESK_DOMAIN_URL}/tickets/{event.ticket_id}" if event.sender.role == RoleEnum.ORG_WORKER else f"{settings.QUICKDESK_DOMAIN_URL}/staff/tickets/{event.ticket_id}",
            },
        )
        
        self.email_service.send(
            to=[event.recipient.email],
            subject=f"New message from {event.sender.name} on ticket #{event.ticket_id}",
            html=html,
        )