from src.models.userNotificationsSettings import UserNotificationsSettingsResponse, UserNotificationsSettingsUpdate
from uuid import UUID
from src.services.userNotificationsSettingsServices import UserNotificationsSettingsServices
from src.Enums.RoleEnum import RoleEnum 
from fastapi import APIRouter, HTTPException, status
from src.core.deps import (
    SessionDep,
    OrgAdminRequired,
    AnyRoleRequired,
)
from src.core.security import TokenPayload

router = APIRouter()
userNotificationsSettingsService = UserNotificationsSettingsServices()


@router.get("/{user_id}", response_model=UserNotificationsSettingsResponse)
def get_user_notifications_settings(user_id: str, session: SessionDep, user: TokenPayload = AnyRoleRequired
                                    ):
    try:
        
        if user.sub != user_id and  RoleEnum.ORG_ADMIN not in user.roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: reader_id does not match authenticated user.")
            
        settings = userNotificationsSettingsService.get_or_create_notifications_settings(
            session=session, user_id=user_id
        )
        return settings
    
    except Exception as e:
        print(f"Unexpected error retrieving notifications settings for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail="Internal server error.")
        
@router.put(
    "/{user_id}",
    response_model=UserNotificationsSettingsResponse,
)
def update_user_notifications_settings(
        user_id: str, settings_update: UserNotificationsSettingsUpdate, session: SessionDep,
        user: TokenPayload = AnyRoleRequired,
        ) -> UserNotificationsSettingsResponse:
    try:
        if user.sub != user_id and RoleEnum.ORG_ADMIN not in user.roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: reader_id does not match authenticated user.")
            
        updated_settings = userNotificationsSettingsService.update_user_notifications_settings(session=session, user_id=user_id, settings_data=settings_update)
        if not updated_settings:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User notifications settings not found.",
            )
        return updated_settings
    except HTTPException:
        raise
    except Exception as e:
        print(f"Unexpected error updating notifications settings for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating user notifications settings.",
        )