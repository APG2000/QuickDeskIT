import logging

from fastapi import APIRouter, HTTPException, status
from src.models.Services import ServiceCreate, ServiceResponse, ServiceUpdate, FullServiceResponse
from src.services.servicesService import ServicesService
from src.core.deps import (
    SessionDep,
    OrgAdminRequired,
    AnyRoleRequired,
)

logger = logging.getLogger(__name__)
router = APIRouter()
serviceService = ServicesService()


@router.post(
    "/create",
    response_model=ServiceResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
def create_service(service_create: ServiceCreate, session: SessionDep):
    try:
        created = serviceService.create_service(session=session, data=service_create)
        if not created:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to create service.",
            )
        logger.info(
            "service.created service_id=%s name=%s",
            created.id, service_create.name,
            extra={"event": "service.created", "service_id": created.id},
        )
        return created
    except HTTPException:
        raise
    except Exception:
        logger.exception("service.create_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating service.",
        )


@router.put(
    "/update/{service_id}",
    response_model=ServiceResponse,
    dependencies=[OrgAdminRequired],
)
def update_service(service_id: int, service_update: ServiceUpdate, session: SessionDep):
    try:
        updated = serviceService.update_service(
            session=session, data=service_update, service_id=service_id
        )
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Service not found.",
            )
        logger.info(
            "service.updated service_id=%s",
            service_id,
            extra={"event": "service.updated", "service_id": service_id},
        )
        return updated
    except HTTPException:
        raise
    except Exception:
        logger.exception("service.update_error service_id=%s", service_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating service.",
        )


@router.get(
    "/{service_id}",
    response_model=FullServiceResponse,
    dependencies=[AnyRoleRequired],
)
def get_service_by_id(service_id: int, session: SessionDep):
    try:
        service = serviceService.get_service(session=session, service_id=service_id)
        if not service:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Service not found.",
            )
        return service
    except HTTPException:
        raise
    except Exception:
        logger.exception("service.get_error service_id=%s", service_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving service.",
        )


@router.get(
    "/org/{org_id}/all",
    response_model=list[FullServiceResponse],
    dependencies=[AnyRoleRequired],
)
def list_services(org_id: int, session: SessionDep):
    """Returns all services for an org. An empty list is a valid 200 response."""
    try:
        return serviceService.list_services(session=session, org_id=org_id)
    except Exception:
        logger.exception("service.list_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving services.",
        )


@router.delete(
    "/delete_service/{service_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
def delete_service(service_id: int, session: SessionDep):
    try:
        deleted = serviceService.delete_service(session=session, service_id=service_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Service not found.",
            )
        logger.info(
            "service.deleted service_id=%s",
            service_id,
            extra={"event": "service.deleted", "service_id": service_id},
        )
        return None
    except HTTPException:
        raise
    except Exception:
        logger.exception("service.delete_error service_id=%s", service_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting service.",
        )
