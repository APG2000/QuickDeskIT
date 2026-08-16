import logging
from sqlmodel import Session, select
from sqlalchemy.exc import NoResultFound

from src.models.PushNotification import PushNotification, PushNotificationCreate, PushNotificationResponse
from src.integrations.sse.notification_stream import notification_stream_manager

logger = logging.getLogger(__name__)


class PushNotificationService:

    def create_notification(self, *, session: Session, data: PushNotificationCreate) -> PushNotificationResponse | None:
        try:
            notification = PushNotification(
                userID=data.userID,
                title=data.title,
                message=data.message,
                type=data.type,
            )
            session.add(notification)
            session.commit()
            session.refresh(notification)
            response = PushNotificationResponse.from_orm(notification)
            notification_stream_manager.publish(response)
            return response
        except Exception:
            session.rollback()
            logger.exception("notification.create_error")
            return None

    def get_notifications_since(
        self,
        *,
        session: Session,
        user_id: str,
        last_event_id: int | None,
    ) -> list[PushNotificationResponse]:
        if last_event_id is None:
            return []

        notifications = session.exec(
            select(PushNotification)
            .where(PushNotification.userID == user_id)
            .where(PushNotification.id > last_event_id)
            .order_by(PushNotification.id.asc())
        ).all()
        return [PushNotificationResponse.from_orm(notification) for notification in notifications]

    def get_notifications_by_user(self, *, session: Session, user_id: str) -> list[PushNotificationResponse]:
        notifications = session.exec(
            select(PushNotification)
            .where(PushNotification.userID == user_id)
            .order_by(PushNotification.createdAt.desc())
        ).all()
        return [PushNotificationResponse.from_orm(n) for n in notifications]

    def mark_as_read(self, *, session: Session, notification_id: int, user_id: str) -> PushNotificationResponse | None:
        try:
            notification = session.exec(
                select(PushNotification)
                .where(PushNotification.id == notification_id)
                .where(PushNotification.userID == user_id)
            ).one()
            notification.isRead = True
            session.add(notification)
            session.commit()
            session.refresh(notification)
            return PushNotificationResponse.from_orm(notification)
        except NoResultFound:
            logger.warning("notification.not_found notification_id=%s user_id=%s", notification_id, user_id)
            return None

    def mark_all_as_read(self, *, session: Session, user_id: str) -> int:
        notifications = session.exec(
            select(PushNotification)
            .where(PushNotification.userID == user_id)
            .where(PushNotification.isRead == False)
        ).all()
        for n in notifications:
            n.isRead = True
            session.add(n)
        session.commit()
        return len(notifications)

    def delete_notification(self, *, session: Session, notification_id: int, user_id: str) -> bool:
        notification = session.exec(
            select(PushNotification)
            .where(PushNotification.id == notification_id)
            .where(PushNotification.userID == user_id)
        ).first()
        if not notification:
            return False
        try:
            session.delete(notification)
            session.commit()
            return True
        except Exception:
            session.rollback()
            logger.exception("notification.delete_error notification_id=%s", notification_id)
            raise

    def delete_all_notifications(self, *, session: Session, user_id: str) -> int:
        notifications = session.exec(
            select(PushNotification)
            .where(PushNotification.userID == user_id)
        ).all()
        count = len(notifications)
        try:
            for n in notifications:
                session.delete(n)
            session.commit()
            return count
        except Exception:
            session.rollback()
            logger.exception("notification.delete_all_error user_id=%s", user_id)
            raise


    def get_unread_count(self, *, session: Session, user_id: str) -> int:
        notifications = session.exec(
            select(PushNotification)
            .where(PushNotification.userID == user_id)
            .where(PushNotification.isRead == False)
        ).all()
        return len(notifications)
