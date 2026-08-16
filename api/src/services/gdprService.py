import asyncio
import logging
from datetime import datetime, timezone
from uuid import UUID

from motor.motor_asyncio import AsyncIOMotorDatabase
from sqlmodel import Session, select

from src.models.gdpr import GdprDeletionLog
from src.models.Ticket import TicketBase
from src.models.PushNotification import PushNotification
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.core.security import TokenPayload
from src.services.minioService import MinioService
from src.services.userService import UserService
from src.services.TicketServices import TicketBaseService

logger = logging.getLogger(__name__)

ANONYMIZED_USER_ID = UUID("00000000-0000-0000-0000-000000000000")
ANONYMIZED_NAME = "[Deleted User]"

# Statuses considered "active" — tickets in these states are closed before anonymization
ACTIVE_STATUSES = {TicketStatusEnum.OPEN, TicketStatusEnum.IN_PROGRESS, TicketStatusEnum.REOPENED}


class GdprService:
    def __init__(self) -> None:
        self.minio = MinioService()
        self.user_service = UserService()
        self.ticket_service = TicketBaseService()

    # ── Public entry point ────────────────────────────────────────────────────

    async def anonymize_user(
        self,
        *,
        user_id: str,
        session: Session,
        mongo_db: AsyncIOMotorDatabase,
    ) -> GdprDeletionLog:
        """
        Full GDPR anonymization flow (Abordagem C):
          1. Create audit log entry
          2. Close all active tickets created by the user (BEFORE Keycloak deletion,
             so the changer name can still be resolved)
          3. Anonymize PostgreSQL identifiers
          4. Anonymize MongoDB messages — delete attachments, anonymize sender
          5. Delete MinIO profile picture
          6. Delete PushNotifications
          7. Delete Keycloak account
          8. Mark audit log as completed

        All blocking I/O is offloaded via asyncio.to_thread() to avoid
        blocking the FastAPI event loop.
        """
        log = await asyncio.to_thread(
            self._create_log, user_id=user_id, session=session
        )

        try:
            # Step 1 — Close active tickets BEFORE Keycloak deletion
            # (close_ticket internally calls get_user_from_keycloak for the history log)
            tickets_closed = await asyncio.to_thread(
                self._close_active_tickets, user_id=user_id, session=session
            )

            # Step 2 — Anonymize PostgreSQL identifiers
            tickets_anonymized = await asyncio.to_thread(
                self._anonymize_postgres, user_id=user_id, session=session
            )

            # Step 3 — Anonymize MongoDB messages + delete attachments (native async)
            messages_count, attachments_count = await self._anonymize_mongo(
                user_id=user_id, mongo_db=mongo_db
            )

            # Step 4 — Delete push notifications
            notifications_count = await asyncio.to_thread(
                self._delete_push_notifications, user_id=user_id, session=session
            )

            # Step 5 — Delete profile picture from MinIO
            await asyncio.to_thread(
                self._delete_profile_picture, user_id=user_id
            )

            # Step 6 — Delete Keycloak account (must be last — other steps may need it)
            await asyncio.to_thread(
                self.user_service.delete_user_in_keycloak, user_id=user_id
            )

            await asyncio.to_thread(
                self._complete_log,
                log=log,
                session=session,
                tickets_anonymized=tickets_anonymized,
                tickets_closed=tickets_closed,
                messages_count=messages_count,
                attachments_count=attachments_count,
                notifications_count=notifications_count,
            )

            logger.info(
                "gdpr.anonymization_completed user_id=%s tickets_closed=%d "
                "tickets_anonymized=%d messages=%d attachments=%d notifications=%d",
                user_id,
                tickets_closed,
                tickets_anonymized,
                messages_count,
                attachments_count,
                notifications_count,
                extra={"event": "gdpr.anonymization_completed", "user_id": user_id},
            )

        except Exception as exc:
            await asyncio.to_thread(
                self._fail_log, log=log, session=session, error=str(exc)
            )
            logger.exception(
                "gdpr.anonymization_failed user_id=%s error=%s",
                user_id, str(exc),
                extra={"event": "gdpr.anonymization_failed", "user_id": user_id},
            )
            raise

        return log

    # ── Active ticket closing (sync — called via to_thread) ───────────────────

    def _close_active_tickets(self, *, user_id: str, session: Session) -> int:
        """
        Closes all OPEN, IN_PROGRESS, and REOPENED tickets created by the user.
        Must run BEFORE Keycloak deletion so the ticket history can record
        the changer name correctly.
        """
        uid = UUID(user_id)
        active_tickets = session.exec(
            select(TicketBase).where(
                TicketBase.userID == uid,
                TicketBase.ticketStatus.in_(ACTIVE_STATUSES),
            )
        ).all()

        closed_count = 0
        for ticket in active_tickets:
            ticket.ticketStatus = TicketStatusEnum.CLOSED
            ticket.closedAt = datetime.now(timezone.utc)
            ticket.isActive = False
            ticket.updatedAt = datetime.now(timezone.utc)
            session.add(ticket)
            closed_count += 1
            logger.debug(
                "gdpr.ticket_closed ticket_id=%s user_id=%s",
                ticket.id, user_id,
            )

        session.commit()

        logger.info(
            "gdpr.active_tickets_closed user_id=%s count=%d",
            user_id, closed_count,
        )
        return closed_count

    # ── PostgreSQL anonymization (sync — called via to_thread) ────────────────

    def _anonymize_postgres(self, *, user_id: str, session: Session) -> int:
        """
        Anonymizes TicketBase rows created by the user:
          - creatorName → ANONYMIZED_NAME
          - userID      → ANONYMIZED_USER_ID (tombstone)

        TicketHistory, TicketAssignment, TicketRating are preserved as
        operational/audit data. Worker names are never touched.
        """
        uid = UUID(user_id)
        tickets = session.exec(
            select(TicketBase).where(TicketBase.userID == uid)
        ).all()

        for ticket in tickets:
            ticket.creatorName = ANONYMIZED_NAME
            ticket.userID = ANONYMIZED_USER_ID
            session.add(ticket)

        session.commit()

        logger.debug(
            "gdpr.postgres_anonymized user_id=%s tickets=%d",
            user_id, len(tickets),
        )
        return len(tickets)

    # ── Push notifications (sync — called via to_thread) ──────────────────────

    def _delete_push_notifications(
        self, *, user_id: str, session: Session
    ) -> int:
        notifications = session.exec(
            select(PushNotification).where(PushNotification.userID == user_id)
        ).all()

        for n in notifications:
            session.delete(n)

        session.commit()

        logger.debug(
            "gdpr.notifications_deleted user_id=%s count=%d",
            user_id, len(notifications),
        )
        return len(notifications)

    # ── MongoDB (async — runs in event loop) ──────────────────────────────────

    async def _anonymize_mongo(
        self,
        *,
        user_id: str,
        mongo_db: AsyncIOMotorDatabase,
    ) -> tuple[int, int]:
        """
        For every message sent by the user:
          - senderName → ANONYMIZED_NAME
          - senderID   → "deleted"
          - attachments → deleted from MinIO and cleared

        Message content is preserved as operational context.
        """
        collection = mongo_db["messages"]
        cursor = collection.find({"senderID": user_id})

        messages_count = 0
        attachments_count = 0

        async for doc in cursor:
            for attachment in doc.get("attachments", []):
                file_key = attachment.get("fileKey")
                if file_key:
                    try:
                        await asyncio.to_thread(
                            self.minio.delete_file, object_name=file_key
                        )
                        attachments_count += 1
                        logger.debug(
                            "gdpr.attachment_deleted user_id=%s file_key=%s",
                            user_id, file_key,
                        )
                    except Exception:
                        logger.warning(
                            "gdpr.attachment_delete_failed user_id=%s file_key=%s",
                            user_id, file_key,
                        )

            await collection.update_one(
                {"_id": doc["_id"]},
                {
                    "$set": {
                        "senderName": ANONYMIZED_NAME,
                        "senderID": "deleted",
                        "attachments": [],
                    }
                },
            )
            messages_count += 1

        logger.debug(
            "gdpr.mongo_anonymized user_id=%s messages=%d attachments=%d",
            user_id, messages_count, attachments_count,
        )
        return messages_count, attachments_count

    # ── MinIO profile picture (sync — called via to_thread) ───────────────────

    def _delete_profile_picture(self, *, user_id: str) -> None:
        try:
            objects = self.minio.client.list_objects(
                self.user_service.profile_pic_bucket, prefix=user_id
            )
            for obj in objects:
                self.minio.client.remove_object(
                    self.user_service.profile_pic_bucket, obj.object_name
                )
                logger.debug(
                    "gdpr.profile_pic_deleted user_id=%s object=%s",
                    user_id, obj.object_name,
                )
        except Exception:
            logger.warning(
                "gdpr.profile_pic_delete_failed user_id=%s", user_id
            )

    # ── Log helpers (sync — called via to_thread) ─────────────────────────────

    def _create_log(self, *, user_id: str, session: Session) -> GdprDeletionLog:
        log = GdprDeletionLog(
            user_id=user_id,
            requested_at=datetime.now(timezone.utc),
            status="pending",
        )
        session.add(log)
        session.commit()
        session.refresh(log)
        return log

    def _complete_log(
        self,
        *,
        log: GdprDeletionLog,
        session: Session,
        tickets_anonymized: int,
        tickets_closed: int,
        messages_count: int,
        attachments_count: int,
        notifications_count: int,
    ) -> None:
        log.executed_at = datetime.now(timezone.utc)
        log.tickets_anonymized = tickets_anonymized
        log.tickets_closed = tickets_closed
        log.messages_anonymized = messages_count
        log.attachments_deleted = attachments_count
        log.notifications_deleted = notifications_count
        log.status = "completed"
        session.add(log)
        session.commit()
        session.refresh(log)

    def _fail_log(
        self, *, log: GdprDeletionLog, session: Session, error: str
    ) -> None:
        log.status = "failed"
        log.error_detail = error
        session.add(log)
        session.commit()


    # ── Data export ───────────────────────────────────────────────────────────

    async def export_user_data(
        self,
        *,
        user_id: str,
        session: Session,
        mongo_db: AsyncIOMotorDatabase,
        current_user: "TokenPayload",
    ) -> dict:
        """
        Aggregates ALL personal data held by the platform for the given user
        into a single serialisable dict. Covers:
          - Profile (from JWT — no Keycloak call)
          - Tickets created (with history, assignments, rating)
          - Messages sent (content + attachment metadata, no presigned URLs)
          - Form submissions
          - Push notifications

        All blocking I/O is offloaded via asyncio.to_thread().
        """
        from datetime import datetime, timezone

        # Profile from JWT token — no Keycloak HTTP call needed
        profile = {
            "userId": str(current_user.sub),
            "username": current_user.username,
            "email": current_user.email,
        }

        # Run PostgreSQL queries concurrently
        tickets_task = asyncio.to_thread(
            self._get_tickets_for_export, user_id=user_id, session=session
        )
        notifications_task = asyncio.to_thread(
            self._get_notifications_for_export, user_id=user_id, session=session
        )

        # Run MongoDB queries concurrently with PostgreSQL
        messages_task = self._get_messages_for_export(
            user_id=user_id, mongo_db=mongo_db
        )
        submissions_task = self._get_form_submissions_for_export(
            user_id=user_id, mongo_db=mongo_db
        )

        tickets, notifications, messages, submissions = await asyncio.gather(
            tickets_task,
            notifications_task,
            messages_task,
            submissions_task,
        )

        logger.info(
            "gdpr.export_completed user_id=%s tickets=%d messages=%d "
            "submissions=%d notifications=%d",
            user_id, len(tickets), len(messages), len(submissions), len(notifications),
            extra={"event": "gdpr.export_completed", "user_id": user_id},
        )

        return {
            "export_date": datetime.now(timezone.utc).isoformat(),
            "platform": "QuickDesk IT Support Platform",
            "user_id": user_id,
            "profile": profile,
            "tickets": tickets,
            "messages": messages,
            "form_submissions": submissions,
            "notifications": notifications,
        }

    # ── PostgreSQL export helpers (sync — called via to_thread) ───────────────

    def _get_tickets_for_export(self, *, user_id: str, session: Session) -> list:
        """
        Returns all tickets created by the user, including per-ticket
        history, assignments, and rating.
        """
        from src.models.Ticket import TicketHistory, TicketAssignment, TicketRating

        uid = UUID(user_id)
        tickets = session.exec(
            select(TicketBase).where(TicketBase.userID == uid)
        ).all()

        result = []
        for t in tickets:
            # History entries for this ticket
            history = session.exec(
                select(TicketHistory).where(TicketHistory.ticketId == t.id)
            ).all()

            # Assignment records for this ticket
            assignments = session.exec(
                select(TicketAssignment).where(TicketAssignment.ticketId == t.id)
            ).all()

            # Rating if exists
            rating = session.get(TicketRating, t.id)

            result.append({
                "id": t.id,
                "status": t.ticketStatus if isinstance(t.ticketStatus, str) else t.ticketStatus.value,
                "priority": t.ticketPriority if isinstance(t.ticketPriority, str) else t.ticketPriority.value,
                "description": t.description,
                "serviceName": t.serviceName,
                "categoryName": t.categoryName,
                "creatorName": t.creatorName,
                "assignedWorkerName": t.assignedWorkerName,
                "createdAt": t.createdAt.isoformat() if t.createdAt else None,
                "updatedAt": t.updatedAt.isoformat() if t.updatedAt else None,
                "closedAt": t.closedAt.isoformat() if t.closedAt else None,
                "history": [
                    {
                        "changeType": h.changeType if isinstance(h.changeType, str) else h.changeType.value,
                        "oldValue": h.oldValue,
                        "newValue": h.newValue,
                        "changedByName": h.changedByName,
                        "changedAt": h.changedAt.isoformat() if h.changedAt else None,
                    }
                    for h in history
                ],
                "assignments": [
                    {
                        "assignedWorkerName": a.assignedWorkerName,
                        "assignedAt": a.assignedAt.isoformat() if a.assignedAt else None,
                        "unassignedAt": a.unassignedAt.isoformat() if a.unassignedAt else None,
                    }
                    for a in assignments
                ],
                "rating": {
                    "rating": rating.rating,
                    "description": rating.description,
                    "createdAt": rating.createdAt.isoformat() if rating.createdAt else None,
                } if rating else None,
            })

        return result

    def _get_notifications_for_export(
        self, *, user_id: str, session: Session
    ) -> list:
        notifications = session.exec(
            select(PushNotification).where(PushNotification.userID == user_id)
        ).all()
        return [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "isRead": n.isRead,
                "ticketID": n.ticketID,
                "type": n.type,
                "createdAt": n.createdAt.isoformat() if n.createdAt else None,
            }
            for n in notifications
        ]

    # ── MongoDB export helpers (async — runs in event loop) ───────────────────

    async def _get_messages_for_export(
        self, *, user_id: str, mongo_db: AsyncIOMotorDatabase
    ) -> list:
        """
        Returns all messages sent by the user. Attachment metadata (name,
        type, size) is included. Presigned URLs are intentionally excluded —
        they expire and would be useless in a downloaded file.
        """
        collection = mongo_db["messages"]
        cursor = collection.find({"senderID": user_id})
        results = []
        async for doc in cursor:
            results.append({
                "id": str(doc["_id"]),
                "ticketID": doc.get("ticketID"),
                "content": doc.get("content"),
                "senderName": doc.get("senderName"),
                "senderRole": doc.get("senderRole"),
                "createdAt": doc["createdAt"].isoformat() if doc.get("createdAt") else None,
                "readAt": doc["readAt"].isoformat() if doc.get("readAt") else None,
                "attachments": [
                    {
                        "fileName": a.get("fileName"),
                        "mimeType": a.get("mimeType"),
                        "size": a.get("size"),
                        # fileKey intentionally omitted — internal storage reference
                    }
                    for a in doc.get("attachments", [])
                ],
            })
        return results

    async def _get_form_submissions_for_export(
        self, *, user_id: str, mongo_db: AsyncIOMotorDatabase
    ) -> list:
        """
        Returns all form submissions created by the user, including
        all form field responses.
        """
        collection = mongo_db["formsubmissions"]
        cursor = collection.find({"userID": user_id})
        results = []
        async for doc in cursor:
            results.append({
                "id": str(doc["_id"]),
                "ticketID": doc.get("ticketID"),
                "serviceID": doc.get("serviceID"),
                "categoryID": doc.get("categoryID"),
                "responses": doc.get("responses", []),
                "submittedAt": doc.get("createdAt", doc.get("_id")).generation_time.isoformat()
                    if hasattr(doc.get("_id"), "generation_time") else None,
            })
        return results