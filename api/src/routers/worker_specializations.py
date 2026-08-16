import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from src.core.deps import OrgAdminRequired, SessionDep, StaffRequired, get_current_user
from src.core.security import TokenPayload
from src.models.worker_specialization import (
    WorkerAvailabilityUpdate,
    WorkerProfileCreate,
    WorkerProfileRead,
    WorkerProfileUpdate,
    WorkerSpecializationCreate,
    WorkerSpecializationRead,
    WorkerWithSpecializations,
)
from src.services.workerProfileService import WorkerProfileService

logger = logging.getLogger(__name__)
router = APIRouter()
service = WorkerProfileService()


@router.post(
    "/profile",
    response_model=WorkerProfileRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
def create_worker_profile(session: SessionDep, data: WorkerProfileCreate):
    try:
        profile = service.create_profile(session, data)
        logger.info(
            "worker_profile.created worker_id=%s org_id=%s",
            data.workerID, data.organizationID,
            extra={"event": "worker_profile.created", "worker_id": str(data.workerID)},
        )
        return WorkerProfileRead.model_validate(profile)
    except HTTPException:
        raise
    except Exception:
        logger.exception("worker_profile.create_error worker_id=%s", data.workerID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create worker profile.",
        )


@router.get(
    "/profile/me",
    response_model=WorkerProfileRead,
    dependencies=[StaffRequired],
)
def get_my_profile(
    session: SessionDep,
    user: TokenPayload = Depends(get_current_user),
):
    profile = service.get_profile_by_worker(session, UUID(user.sub))
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Ask an admin to create your worker profile.",
        )
    return WorkerProfileRead.model_validate(profile)


@router.get(
    "/profile/{worker_id}",
    response_model=WorkerProfileRead,
    dependencies=[OrgAdminRequired],
)
def get_worker_profile(session: SessionDep, worker_id: UUID):
    profile = service.get_profile_by_worker(session, worker_id)
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Worker profile not found.",
        )
    return WorkerProfileRead.model_validate(profile)


@router.patch(
    "/profile/{worker_id}",
    response_model=WorkerProfileRead,
    dependencies=[OrgAdminRequired],
)
def update_worker_profile(
    session: SessionDep, worker_id: UUID, data: WorkerProfileUpdate
):
    try:
        profile = service.update_profile(session, worker_id, data)
        if not profile:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Worker profile not found.",
            )
        logger.info(
            "worker_profile.updated worker_id=%s",
            worker_id,
            extra={"event": "worker_profile.updated", "worker_id": str(worker_id)},
        )
        return WorkerProfileRead.model_validate(profile)
    except HTTPException:
        raise
    except Exception:
        logger.exception("worker_profile.update_error worker_id=%s", worker_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating worker profile.",
        )


@router.patch(
    "/profile/{worker_id}/availability",
    response_model=WorkerProfileRead,
    dependencies=[OrgAdminRequired],
)
def update_availability(
    session: SessionDep, worker_id: UUID, data: WorkerAvailabilityUpdate
):
    try:
        profile = service.update_availability(session, worker_id, data)
        if not profile:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Worker profile not found.",
            )
        logger.info(
            "worker_profile.availability_updated worker_id=%s available=%s",
            worker_id, data.available,
            extra={"event": "worker_profile.availability_updated", "worker_id": str(worker_id)},
        )
        return WorkerProfileRead.model_validate(profile)
    except HTTPException:
        raise
    except Exception:
        logger.exception("worker_profile.availability_update_error worker_id=%s", worker_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating worker availability.",
        )


@router.delete(
    "/profile/{worker_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
def delete_worker_profile(session: SessionDep, worker_id: UUID):
    try:
        deleted = service.delete_profile(session, worker_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Worker profile not found.",
            )
        logger.info(
            "worker_profile.deleted worker_id=%s",
            worker_id,
            extra={"event": "worker_profile.deleted", "worker_id": str(worker_id)},
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("worker_profile.delete_error worker_id=%s", worker_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting worker profile.",
        )


@router.post(
    "/specialization",
    response_model=WorkerSpecializationRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
def add_specialization(session: SessionDep, data: WorkerSpecializationCreate):
    try:
        spec = service.add_specialization(session, data)
        result = service.to_specialization_read(session, spec)
        logger.info(
            "worker_specialization.added worker_id=%s category_id=%s",
            data.workerID, data.categoryID,
            extra={"event": "worker_specialization.added", "worker_id": str(data.workerID), "category_id": data.categoryID},
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except HTTPException:
        raise
    except Exception:
        logger.exception("worker_specialization.add_error worker_id=%s", getattr(data, "workerID", "?"))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to add specialization.",
        )


@router.put(
    "/worker/{worker_id}/specializations",
    response_model=list[WorkerSpecializationRead],
    dependencies=[OrgAdminRequired],
)
def set_worker_specializations(
    session: SessionDep,
    worker_id: UUID,
    category_ids: list[int],
):
    """Replace ALL specializations for a worker. Used by the admin modal."""
    try:
        service.set_worker_specializations(session, worker_id, category_ids)
        result = service.get_specialization_reads_by_worker(session, worker_id)
        logger.info(
            "worker_specialization.set worker_id=%s categories=%s",
            worker_id, category_ids,
            extra={"event": "worker_specialization.set", "worker_id": str(worker_id)},
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except HTTPException:
        raise
    except Exception:
        logger.exception("worker_specialization.set_error worker_id=%s", worker_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while setting worker specializations.",
        )


@router.delete(
    "/specialization/{specialization_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
def remove_specialization(session: SessionDep, specialization_id: int):
    try:
        deleted = service.remove_specialization(session, specialization_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Specialization not found.",
            )
        logger.info(
            "worker_specialization.removed specialization_id=%s",
            specialization_id,
            extra={"event": "worker_specialization.removed", "specialization_id": specialization_id},
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("worker_specialization.remove_error specialization_id=%s", specialization_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while removing specialization.",
        )


@router.delete(
    "/worker/{worker_id}/specialization/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
def remove_specialization_by_worker_and_category(
    session: SessionDep, worker_id: UUID, category_id: int
):
    try:
        deleted = service.remove_specialization_by_worker_and_category(
            session, worker_id, category_id
        )
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Specialization not found.",
            )
        logger.info(
            "worker_specialization.removed worker_id=%s category_id=%s",
            worker_id, category_id,
            extra={"event": "worker_specialization.removed", "worker_id": str(worker_id), "category_id": category_id},
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception(
            "worker_specialization.remove_error worker_id=%s category_id=%s",
            worker_id, category_id,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while removing specialization.",
        )


@router.get(
    "/worker/{worker_id}",
    response_model=WorkerWithSpecializations,
    dependencies=[OrgAdminRequired],
)
def get_worker_with_specializations(session: SessionDep, worker_id: UUID):
    result = service.get_worker_with_specializations(session, worker_id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Worker profile not found.",
        )
    return result


@router.get(
    "/organization/{org_id}",
    response_model=list[WorkerWithSpecializations],
    dependencies=[OrgAdminRequired],
)
def get_all_workers(session: SessionDep, org_id: int):
    """Returns all workers in the organisation with their specializations and live workload."""
    try:
        return service.get_all_workers_with_specializations(session, org_id)
    except Exception:
        logger.exception("worker_profile.list_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving workers.",
        )


@router.get(
    "/category/{category_id}",
    response_model=list[WorkerSpecializationRead],
    dependencies=[OrgAdminRequired],
)
def get_workers_by_category(session: SessionDep, category_id: int):
    try:
        return service.get_specialization_reads_by_category(session, category_id)
    except Exception:
        logger.exception("worker_specialization.list_by_category_error category_id=%s", category_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving workers by category.",
        )
