import logging
from fastapi import APIRouter, HTTPException, status
from fastapi.responses import JSONResponse

from src.core.deps import SessionDep, MongoDep, AnyRoleRequired
from src.core.security import TokenPayload
from src.Enums.RoleEnum import RoleEnum
from src.models.gdpr import GdprDeletionLogRead
from src.services.gdprService import GdprService

logger = logging.getLogger(__name__)
router = APIRouter()
gdpr_service = GdprService()


def _assert_self_or_admin(current_user: TokenPayload, user_id: str) -> None:
    """
    Enforces RBAC: only the user themselves or an ORG_ADMIN can access
    GDPR endpoints for a given user_id. Mirrors the pattern used in
    user.py (delete_user, update_user, etc.).
    """
    if str(current_user.sub) != user_id and RoleEnum.ORG_ADMIN not in current_user.roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied.",
        )


@router.post(
    "/{user_id}/anonymize",
    response_model=GdprDeletionLogRead,
    status_code=status.HTTP_200_OK,
    summary="GDPR Right to be Forgotten — anonymize user data",
    description=(
        "Closes all active tickets created by the user, then anonymizes all "
        "personal identifiers: ticket creator name, message sender identity, "
        "attachments, profile picture, and push notifications. "
        "Operational data (ticket content, message text, history) is preserved. "
        "An audit log entry is created. The Keycloak account is deleted last."
    ),
)
async def anonymize_user(
    user_id: str,
    session: SessionDep,
    mongo_db: MongoDep,
    current_user: TokenPayload = AnyRoleRequired,
) -> GdprDeletionLogRead:
    _assert_self_or_admin(current_user, user_id)

    logger.info(
        "gdpr.anonymization_requested user_id=%s requested_by=%s",
        user_id,
        current_user.sub,
        extra={"event": "gdpr.anonymization_requested", "user_id": user_id},
    )

    try:
        log = await gdpr_service.anonymize_user(
            user_id=user_id,
            session=session,
            mongo_db=mongo_db,
        )
        return log
    except HTTPException:
        raise
    except Exception:
        logger.exception("gdpr.anonymization_error user_id=%s", user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An error occurred during data anonymization. Please try again.",
        )


@router.get(
    "/{user_id}/export",
    status_code=status.HTTP_200_OK,
    summary="GDPR Data Export — download all personal data",
    description=(
        "Returns a JSON document containing all personal data held by the platform "
        "for the given user: profile information, tickets created, messages sent, "
        "and push notifications. "
        "Only the user themselves can request this export."
    ),
)
async def export_user_data(
    user_id: str,
    session: SessionDep,
    mongo_db: MongoDep,
    current_user: TokenPayload = AnyRoleRequired,
) -> JSONResponse:
    # Only the user themselves can export their own data.
    # ORG_ADMIN is intentionally excluded — data export is a personal right,
    # not an administrative action (GDPR Art. 15).
    if str(current_user.sub) != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only export your own data.",
        )

    logger.info(
        "gdpr.export_requested user_id=%s requested_by=%s",
        user_id,
        current_user.sub,
        extra={"event": "gdpr.export_requested", "user_id": user_id},
    )

    try:
        payload = await gdpr_service.export_user_data(
            user_id=user_id,
            session=session,
            mongo_db=mongo_db,
            current_user=current_user,
        )
        return JSONResponse(
            content=payload,
            headers={
                "Content-Disposition": f'attachment; filename="quickdesk-data-{user_id}.json"',
                "Content-Type": "application/json",
            },
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("gdpr.export_error user_id=%s", user_id)
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An error occurred while exporting your data. Please try again.",
        )