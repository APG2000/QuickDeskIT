


from src.models.userNotificationsSettings import UserNotificationsSettings, UserNotificationsSettingsResponse, UserNotificationsSettingsUpdate
from sqlmodel import UUID, Session, select


class UserNotificationsSettingsServices:
  
    def get_user_notifications_settings(self,session:Session, user_id:UUID) -> UserNotificationsSettingsResponse:
        try:
            settings = session.exec(select(UserNotificationsSettings).where(UserNotificationsSettings.userID == user_id)).first()
            if not settings:
                raise Exception("User notifications settings not found.")
            return UserNotificationsSettingsResponse(
                userID=settings.userID,
                emailNotificationsEnabled=settings.emailNotificationsEnabled,
                pushNotificationsEnabled=settings.pushNotificationsEnabled,
                messageNotificationsEnabled=settings.messageNotificationsEnabled,
                ticketUpdatesEnabled=settings.ticketUpdatesEnabled
            )
        except Exception as e:
            print(f"Error retrieving notifications settings for user {user_id}: {e}")
            raise Exception("Failed to retrieve user notifications settings.")

    def update_user_notifications_settings(self, session: Session, user_id: UUID, settings_data: UserNotificationsSettingsUpdate) -> UserNotificationsSettingsResponse:
        try:
            existing_settings = session.exec(select(UserNotificationsSettings).where(UserNotificationsSettings.userID == user_id)).first()
            if not existing_settings:
                raise Exception("User notifications settings not found.")
            for field, value in settings_data.dict(exclude_unset=True).items():
                if value is not None:
                    setattr(existing_settings, field, value)
            session.add(existing_settings)
            session.commit()
            session.refresh(existing_settings)
            return UserNotificationsSettingsResponse(
                userID=existing_settings.userID,
                emailNotificationsEnabled=existing_settings.emailNotificationsEnabled,
                pushNotificationsEnabled=existing_settings.pushNotificationsEnabled,
                messageNotificationsEnabled=existing_settings.messageNotificationsEnabled,
                ticketUpdatesEnabled=existing_settings.ticketUpdatesEnabled
            )
        except Exception as e:
            print(f"Error updating notifications settings for user {user_id}: {e}")
            raise Exception("Failed to update user notifications settings.")
        
        
    def create_user_notifications_settings(self, session: Session, user_id: UUID) -> UserNotificationsSettingsResponse:
        try:
            new_settings = UserNotificationsSettings(
                userID=user_id,
                emailNotificationsEnabled=True,
                pushNotificationsEnabled=True,
                messageNotificationsEnabled=True,
                ticketUpdatesEnabled=True
            )
            session.add(new_settings)
            session.commit()
            session.refresh(new_settings)
            return UserNotificationsSettingsResponse(
                userID=new_settings.userID,
                emailNotificationsEnabled=new_settings.emailNotificationsEnabled,
                pushNotificationsEnabled=new_settings.pushNotificationsEnabled,
                messageNotificationsEnabled=new_settings.messageNotificationsEnabled,
                ticketUpdatesEnabled=new_settings.ticketUpdatesEnabled
            )
        except Exception as e:
            print(f"Error creating notifications settings for user {user_id}: {e}")
            raise Exception("Failed to create user notifications settings.")
        
    def get_or_create_notifications_settings(self, session: Session, user_id: UUID) -> UserNotificationsSettingsResponse:
        try:
            settings = session.exec(select(UserNotificationsSettings).where(UserNotificationsSettings.userID == user_id)).first()
            if settings:
                return UserNotificationsSettingsResponse(
                    userID=settings.userID,
                    emailNotificationsEnabled=settings.emailNotificationsEnabled,
                    pushNotificationsEnabled=settings.pushNotificationsEnabled,
                    messageNotificationsEnabled=settings.messageNotificationsEnabled,
                    ticketUpdatesEnabled=settings.ticketUpdatesEnabled
                )
            else:
                return self.create_user_notifications_settings(session=session, user_id=user_id)
        except Exception as e:
            print(f"Error retrieving or creating notifications settings for user {user_id}: {e}")
            raise Exception("Failed to retrieve or create user notifications settings.")
            
