import json
import logging

import pika
import redis

from sqlmodel import Session

from src.models.PushNotification import PushNotification
from src.models.Ticket import TicketBase
from core.db import engine as api_engine

from src.services.userNotificationsSettingsServices import UserNotificationsSettingsServices
from settings import settings
from rabbitmq.topology import (
    setup_topology,
    MAX_RETRIES,
    RETRY_QUEUE,
    DLQ_QUEUE,
    ROUTING_KEYS,
)

logger = logging.getLogger(__name__)

userPushNotificationsSettingsServices = UserNotificationsSettingsServices()

DEFAULT_PREFETCH_COUNT   = 10
REDIS_NOTIFICATION_CHANNEL = settings.REDIS_NOTIFICATION_CHANNEL
_HEADER_RETRY_COUNT      = "x-retry-count"



def _build_notification(raw: dict, ticket: TicketBase | None) -> list[PushNotification] | None:
    if ticket is None:
        return None

    user_id     = getattr(ticket, "userID", None)
    worker_id   = getattr(ticket, "assignedTo", None)
    worker_name = getattr(ticket, "assignedWorkerName", None)
    ticket_id   = raw.get("ticket_id")

    try:
        with Session(api_engine) as session:
            user_push_notifications_settings = (
                userPushNotificationsSettingsServices
                .get_or_create_notifications_settings(session, user_id)
            )
    except Exception as e:
        logger.error("push_worker.settings_error user_id=%s error=%s", user_id, e)
        return None

    event_type = raw.get("event_type")

    if event_type == "message.sent":
        recipient    = raw.get("recipient") or {}
        sender       = raw.get("sender") or {}
        recipient_id = recipient.get("id")

        if recipient_id == str(user_id) and not (
            user_push_notifications_settings.messageNotificationsEnabled
            and user_push_notifications_settings.pushNotificationsEnabled
        ):
            return None

        return [
            PushNotification(
                userID=recipient_id,
                type=event_type,
                title=f"New Message on Ticket #{ticket_id}",
                message=(
                    f"Hello {recipient.get('name')} you have a new message "
                    f"from {sender.get('name')} "
                ),
                ticketID=ticket_id,
            )
        ]

    from_notification_templates = {
        "ticket.created":          ("Ticket Created",   "Your ticket #{ticket_id} has been created successfully."),
        "ticket.assigned":         ("Ticket Assigned",  "Ticket #{ticket_id} has been assigned to you."),
        "ticket.status_changed":   ("Status Changed",   "The status of ticket #{ticket_id} has been changed to {status}."),
        "ticket.priority_changed": ("Priority Changed", "The priority of ticket #{ticket_id} has been changed."),
        "ticket.closed":           ("Ticket Closed",    "Ticket #{ticket_id} has been closed."),
        "ticket.reopened":         ("Ticket Reopened",  "Ticket #{ticket_id} has been reopened."),
    }

    if (
        event_type in from_notification_templates
        and user_push_notifications_settings.pushNotificationsEnabled
        and user_push_notifications_settings.ticketUpdatesEnabled
    ):
        title_tmpl, msg_tmpl = from_notification_templates[event_type]
        notifications: list[PushNotification] = []

        if event_type == "ticket.assigned":
            if worker_id is not None:
                notifications.append(PushNotification(
                    userID=str(worker_id),
                    title=title_tmpl,
                    message=msg_tmpl.format(ticket_id=ticket.id),
                    type=event_type,
                    ticketID=ticket_id,
                ))
            if user_id is not None:
                notifications.append(PushNotification(
                    userID=str(user_id),
                    title=title_tmpl,
                    message=msg_tmpl.format(ticket_id=ticket.id).replace(
                        "assigned to you", f"assigned to {worker_name}"
                    ),
                    type=event_type,
                    ticketID=ticket_id,
                ))
        elif user_id is not None and event_type in [
            "ticket.created", "ticket.status_changed",
            "ticket.priority_changed", "ticket.closed", "ticket.reopened",
        ]:
            notifications.append(PushNotification(
                userID=str(user_id),
                title=title_tmpl,
                message=msg_tmpl.format(
                    ticket_id=ticket.id,
                    status=getattr(ticket, "ticketStatus", "?"),
                ),
                type=event_type,
                ticketID=ticket_id,
            ))

        if notifications:
            return notifications

    return None



class RabbitMQConsumer:

    def __init__(self):
        # Declare full topology before opening the consumer connection so the
        # topology connection is separate and cleanly closed.
        setup_topology()

        credentials = pika.PlainCredentials(
            settings.RABBITMQ_USER, settings.RABBITMQ_PASSWORD
        )
        params = pika.ConnectionParameters(
            host=settings.RABBITMQ_HOST,
            port=settings.RABBITMQ_PORT,
            virtual_host=settings.RABBITMQ_VHOST,
            credentials=credentials,
            heartbeat=600,
            blocked_connection_timeout=300,
        )
        self._conn = pika.BlockingConnection(params)
        self._ch   = self._conn.channel()


    def _publish_notifications(self, notifications: list[PushNotification]) -> None:
        if not settings.REDIS_URL:
            return
        try:
            redis_client = redis.from_url(
                settings.REDIS_URL, encoding="utf-8", decode_responses=True
            )
            for notification in notifications:
                payload = notification.model_dump(mode="json")
                redis_client.publish(
                    REDIS_NOTIFICATION_CHANNEL,
                    json.dumps(payload, ensure_ascii=False),
                )
            redis_client.close()
        except Exception:
            logger.exception("push_worker.redis_publish_failed")


    @staticmethod
    def _get_retry_count(properties: pika.spec.BasicProperties) -> int:
        headers = properties.headers or {}
        try:
            return int(headers.get(_HEADER_RETRY_COUNT, 0))
        except (TypeError, ValueError):
            return 0

    def _build_retry_properties(
        self,
        properties: pika.spec.BasicProperties,
        retry_count: int,
    ) -> pika.BasicProperties:
        headers = dict(properties.headers or {})
        headers[_HEADER_RETRY_COUNT] = retry_count + 1
        return pika.BasicProperties(
            delivery_mode=2,
            content_type=properties.content_type,
            headers=headers,
        )

    def _handle_failure(
        self,
        method: pika.spec.Basic.Deliver,
        properties: pika.spec.BasicProperties,
        body: bytes,
        event_type: str,
        retry_count: int,
        reason: str,
    ) -> None:
        """Route the message to retry queue or DLQ based on retry_count."""
        new_props = self._build_retry_properties(properties, retry_count)

        if retry_count < MAX_RETRIES:
            try:
                self._ch.basic_publish(
                    exchange="",
                    routing_key=RETRY_QUEUE,
                    body=body,
                    properties=new_props,
                )
                self._ch.basic_ack(delivery_tag=method.delivery_tag)
                logger.warning(
                    "push_worker.retry_scheduled event_type=%s retry_count=%d/%d "
                    "reason=%s retry_queue=%s",
                    event_type, retry_count + 1, MAX_RETRIES, reason, RETRY_QUEUE,
                )
            except Exception:
                logger.exception(
                    "push_worker.retry_publish_failed event_type=%s — nacking for requeue",
                    event_type,
                )
                self._ch.basic_nack(delivery_tag=method.delivery_tag, requeue=True)
        else:
            try:
                self._ch.basic_publish(
                    exchange="",
                    routing_key=DLQ_QUEUE,
                    body=body,
                    properties=new_props,
                )
                self._ch.basic_ack(delivery_tag=method.delivery_tag)
                logger.error(
                    "push_worker.dlq_routed event_type=%s retry_count=%d dlq=%s reason=%s",
                    event_type, retry_count, DLQ_QUEUE, reason,
                )
            except Exception:
                logger.exception(
                    "push_worker.dlq_publish_failed event_type=%s — nacking without requeue",
                    event_type,
                )
                self._ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)


    def _on_message(
        self,
        ch: pika.adapters.blocking_connection.BlockingChannel,
        method: pika.spec.Basic.Deliver,
        properties: pika.spec.BasicProperties,
        body: bytes,
    ) -> None:

        try:
            raw = json.loads(body.decode("utf-8"))
        except json.JSONDecodeError:
            logger.warning("push_worker.invalid_json body_preview=%s", body[:200])
            ch.basic_ack(delivery_tag=method.delivery_tag)
            return

        event_type  = raw.get("event_type", "")
        retry_count = self._get_retry_count(properties)

        logger.debug(
            "push_worker.received event_type=%s retry_count=%d",
            event_type, retry_count,
        )

        ticket = None
        try:
            with Session(api_engine) as session:
                ticket = session.get(TicketBase, raw.get("ticket_id"))
        except Exception:
            logger.exception(
                "push_worker.db_error event_type=%s retry_count=%d",
                event_type, retry_count,
            )
            self._handle_failure(
                method, properties, body, event_type, retry_count, reason="db_error"
            )
            return

        result = _build_notification(raw, ticket)
        if result is None:
            ch.basic_ack(delivery_tag=method.delivery_tag)
            return

        try:
            with Session(api_engine) as session:
                session.add_all(result)
                session.commit()
                for n in result:
                    session.refresh(n)
            self._publish_notifications([
                n if isinstance(n, PushNotification)
                else PushNotification.model_validate(n)
                for n in result
            ])
            ch.basic_ack(delivery_tag=method.delivery_tag)
            logger.debug(
                "push_worker.acked event_type=%s notifications=%d",
                event_type, len(result),
            )
        except Exception:
            logger.exception(
                "push_worker.persist_error event_type=%s retry_count=%d",
                event_type, retry_count,
            )
            self._handle_failure(
                method, properties, body, event_type, retry_count, reason="persist_error"
            )


    def start(self) -> None:
        self._ch.basic_qos(prefetch_count=DEFAULT_PREFETCH_COUNT)
        self._ch.basic_consume(
            queue=settings.RABBITMQ_NOTIFICATION_QUEUE,
            on_message_callback=self._on_message,
            auto_ack=False,
        )
        logger.info(
            "push_worker.started queue=%s exchange=%s max_retries=%d retry_queue=%s dlq=%s",
            settings.RABBITMQ_NOTIFICATION_QUEUE,
            settings.RABBITMQ_EXCHANGE,
            MAX_RETRIES,
            RETRY_QUEUE,
            DLQ_QUEUE,
        )
        self._ch.start_consuming()