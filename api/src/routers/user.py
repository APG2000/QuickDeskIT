import logging
import re
from src.models.ProfilePic import ProfilePic
from fastapi import APIRouter, HTTPException, Depends, Form, File, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from fastapi import APIRouter, HTTPException, status
from typing import List
from src.Enums.RoleEnum import RoleEnum
from src.models.user import UserCreate, UserResponse, UserUpdate, UserRoleResponse
from src.services.userService import UserService
from src.services.workerProfileService import WorkerProfileService
from src.models.worker_specialization import WorkerProfileCreate
from src.Enums.RoleEnum import RoleEnum
import logging
from src.core.security import TokenPayload

from src.core.deps import (
    SessionDep,
    OrgAdminRequired,
    StaffRequired,
    AnyRoleRequired
)

logger = logging.getLogger(__name__)
router = APIRouter()
userService = UserService()
workerProfileService = WorkerProfileService()

_UUID_RE = re.compile(
    r"^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$",
    re.IGNORECASE,
)


def assert_valid_uuid(user_id: str) -> None:
    if not _UUID_RE.match(user_id):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid user ID format. Expected a UUID.",
        )


@router.post(
    "/create",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
def create_user(user_create: UserCreate, session: SessionDep):
    created_user = userService.create_user_in_keycloak(data=user_create)
    if not created_user:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Failed to create user")

    logger.info(
        "user.created user_id=%s role=%s",
        created_user.userID, user_create.role,
        extra={"event": "user.created", "user_id": str(created_user.userID)},
    )

    if user_create.role == RoleEnum.ORG_WORKER and user_create.organizationID:
        try:
            workerProfileService.create_profile(
                session=session,
                data=WorkerProfileCreate(
                    workerID=created_user.userID,
                    workerName=f"{user_create.firstName} {user_create.lastName}",
                    organizationID=user_create.organizationID,
                ),
            )
            logger.info(
                "worker_profile.created user_id=%s org_id=%s",
                created_user.userID, user_create.organizationID,
                extra={"event": "worker_profile.created", "user_id": str(created_user.userID)},
            )
        except Exception:
            logger.exception(
                "worker_profile.create_error user_id=%s", created_user.userID
            )

    return created_user

@router.post(
    "/update/profile-pic",    
    status_code=status.HTTP_201_CREATED,
)
def upload_profile_pic(
    user_id: str = Form(...),
    file: UploadFile = File(...),
    current_user: TokenPayload = AnyRoleRequired,

    ):
    
    user = userService.get_user_from_keycloak(user_id=user_id)
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if str(current_user.sub) != str(user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied",
        )
    try:
        success = userService.crete_user_profile_pic(user_id=user_id, file=file)
        if not success:
            raise HTTPException(status_code=400, detail="Failed to upload profile picture")
        return {"message": "Profile picture uploaded successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error uploading profile picture for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while uploading profile picture.",
        )


@router.get("/profile-pic")
def get_profile_pic(user_id: str, current_user: TokenPayload = AnyRoleRequired):
    user = userService.get_user_from_keycloak(user_id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
     
    if str(current_user.sub) != str(user_id) and (RoleEnum.ORG_ADMIN or RoleEnum.ORG_WORKER) not in current_user.roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied",
        )
    
    
    

    profile_pic = userService.get_user_profile_pic(user_id=user_id)
    if not profile_pic:
        raise HTTPException(status_code=404, detail="Profile picture not found")

    stream = userService.minio.client.get_object(
        bucket_name=userService.profile_pic_bucket,
        object_name=profile_pic.fileKey
    )

    return StreamingResponse(
        stream,
        media_type=profile_pic.mimeType or "image/jpeg",
        headers={"Cache-Control": "no-cache"}  # sem cache para garantir que a imagem atualizada é sempre exibida
    )

@router.delete(
    "/delete/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_user(user_id: str, session: SessionDep
    , current_user: TokenPayload = AnyRoleRequired):
    assert_valid_uuid(user_id)
    if str(current_user.sub) != str(user_id) and RoleEnum.ORG_ADMIN not in current_user.roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied",
        )
    try:
        deleted_from_keycloak = userService.delete_user_in_keycloak(user_id=user_id)
        if not deleted_from_keycloak:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found in Keycloak.",
            )
        return None  
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error deleting user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting user.",
        )


@router.put(
    "/update",
    response_model=UserResponse,
    dependencies=[AnyRoleRequired],
    
)
def update_user(
    user_update: UserUpdate,
    current_user: TokenPayload = AnyRoleRequired,

):
    # Utilizador normal só pode atualizar os próprios dados
    if current_user.roles != RoleEnum.ORG_ADMIN and current_user.sub != user_update.userId:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied",
        )

    try:
        updated = userService.update_user_in_keycloak(data=user_update)
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )
        logger.info(
            "user.updated user_id=%s",
            user_update.userId,
            extra={"event": "user.updated", "user_id": str(user_update.userId)},
        )
        return updated
    except HTTPException:
        raise
    except Exception:
        logger.exception("user.update_error user_id=%s", getattr(user_update, "userId", "?"))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating user.",
        )

@router.put(
    "/update/role/{user_id}/{new_role}",
    response_model=UserResponse,
    dependencies=[OrgAdminRequired],
)
def update_user_role(user_id: str, new_role: str, session: SessionDep, organization_id: int = 1):
    assert_valid_uuid(user_id)

    valid_roles = {r.value for r in RoleEnum}
    if new_role not in valid_roles:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid role '{new_role}'. Must be one of: {sorted(valid_roles)}.",
        )

    user = userService.get_user_from_keycloak(user_id=user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    old_role = user.role
    new_role_enum = RoleEnum[new_role]

    success = userService.change_user_role(user_id=user_id, new_role=new_role)
    if not success:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to update user role")

    logger.info(
        "user.role_changed user_id=%s old_role=%s new_role=%s",
        user_id, old_role, new_role_enum,
        extra={"event": "user.role_changed", "user_id": user_id},
    )

    if old_role == RoleEnum.ORG_WORKER:
        try:
            workerProfileService.delete_profile(session=session, worker_id=user_id)
            logger.info(
                "worker_profile.deleted user_id=%s",
                user_id,
                extra={"event": "worker_profile.deleted", "user_id": user_id},
            )
        except Exception:
            logger.exception("worker_profile.delete_error user_id=%s", user_id)

    if new_role_enum == RoleEnum.ORG_WORKER:
        existing = workerProfileService.get_profile_by_worker(session, user_id)
        if not existing:
            try:
                workerProfileService.create_profile(
                    session=session,
                    data=WorkerProfileCreate(
                        workerID=user_id,
                        workerName=f"{user.firstName} {user.lastName}",
                        organizationID=organization_id,
                    ),
                )
                logger.info(
                    "worker_profile.created user_id=%s org_id=%s",
                    user_id, organization_id,
                    extra={"event": "worker_profile.created", "user_id": user_id},
                )
            except Exception:
                logger.exception("worker_profile.create_error user_id=%s", user_id)

    elif old_role == RoleEnum.ORG_WORKER and new_role_enum != RoleEnum.ORG_WORKER:
        try:
            from src.models.worker_specialization import WorkerAvailabilityUpdate
            workerProfileService.update_availability(
                session=session,
                worker_id=user_id,
                data=WorkerAvailabilityUpdate(available=False),
            )
        except Exception:
            logger.exception(
                "worker_profile.deactivate_error user_id=%s", user_id
            )

    user_after = userService.get_user_from_keycloak(user_id=user_id)
    return user_after

     
     
class SendVerificationEmailRequest(BaseModel):
    email: str


@router.put(
    "/send-verification-email/{user_id}",
    status_code=status.HTTP_200_OK,
    dependencies=[AnyRoleRequired],
)
def send_verification_email(user_id: str, payload: SendVerificationEmailRequest, current_user: TokenPayload = AnyRoleRequired):
    assert_valid_uuid(user_id)
    if str(current_user.sub) != str(user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied",
        )
    try:
        success = userService.send_verification_email(user_id=user_id, email=payload.email)
        if not success:
            raise HTTPException(status_code=400, detail="Failed to send verification email")
        return {"message": "Verification email sent successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error sending verification email for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while sending verification email.",
        )


@router.get(
    "/{user_id}",
    response_model=UserResponse,
    dependencies=[StaffRequired],
)
def get_user_by_id(user_id: str):
    assert_valid_uuid(user_id)
    try:
        user = userService.get_user_from_keycloak(user_id=user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )
        return user
    except HTTPException:
        raise
    except Exception:
        logger.exception("user.get_error user_id=%s", user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving user.",
        )


@router.get(
    "/{user_id}/role",
    response_model=RoleEnum,
    dependencies=[OrgAdminRequired],
)
def get_user_role(user_id: str):
    assert_valid_uuid(user_id)
    try:
        role = userService.get_user_role_from_keycloak_by_user_id(user_id=user_id)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )
        return role
    except HTTPException:
        raise
    except Exception:
        logger.exception("user.get_role_error user_id=%s", user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving user role.",
        )


@router.get(
    "/org/{organization_id}",
    response_model=List[UserResponse],
    dependencies=[OrgAdminRequired],
)
def get_all_users(organization_id: int, session: SessionDep):
    try:
        return userService.get_all_users_from_keycloak()
    except Exception:
        logger.exception("user.list_error org_id=%s", organization_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving users.",
        )


@router.get(
    "/org/{org_id}/role/{role}/all",
    response_model=List[UserRoleResponse],
    dependencies=[OrgAdminRequired],
)
def get_users_by_role(org_id: int, role: RoleEnum, session: SessionDep):
    try:
        return userService.get_users_by_role(session=session, role=role, org_id=org_id)
    except HTTPException:
        raise
    except Exception:
        logger.exception("user.list_by_role_error org_id=%s role=%s", org_id, role)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving users by role.",
        )
   
   
   
@router.put(
    "/update/password/{user_id}",
    status_code=status.HTTP_200_OK,
    dependencies=[AnyRoleRequired],
)
def update_user_password(user_id: str,current_user: TokenPayload = AnyRoleRequired):
    assert_valid_uuid(user_id)
    if str(current_user.sub) != str(user_id) and RoleEnum.ORG_ADMIN not in current_user.roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied",
        )
    try:
        success = userService.change_user_password(user_id=user_id)
        if not success:
            raise HTTPException(status_code=400, detail="Failed to update password")
        return {"message": "An email with instructions to reset your password has been sent. "}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error updating password for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating password.",
        )