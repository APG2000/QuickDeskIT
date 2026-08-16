import logging

from fastapi import APIRouter, HTTPException, status
from typing import List
from src.core.deps import SessionDep
from src.services.organizationService import OrganizationService
from src.models.organization import (
    Organization,
    OrganizationCreate,
    OrganizationUpdate,
    OrganizationResponse,
)
from src.core.deps import OrgAdminRequired

logger = logging.getLogger(__name__)
router = APIRouter()
service = OrganizationService()


@router.post(
    "/create",
    response_model=Organization,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
def create_organization(data: OrganizationCreate, session: SessionDep):
    try:
        created = service.create_organization(session, data)
        logger.info(
            "organization.created org_id=%s name=%s",
            created.id, data.name,
            extra={"event": "organization.created", "org_id": created.id},
        )
        return created
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except HTTPException:
        raise
    except Exception:
        logger.exception("organization.create_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating organization.",
        )


@router.get(
    "/org/{org_id}",
    response_model=OrganizationResponse,
    dependencies=[OrgAdminRequired],
)
def get_organization(org_id: int, session: SessionDep):
    try:
        org = service.get_organization(session, org_id)
        if not org:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Organization not found.",
            )
        return org
    except HTTPException:
        raise
    except Exception:
        logger.exception("organization.get_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving organization.",
        )


@router.get(
    "/all",
    response_model=List[OrganizationResponse],
    dependencies=[OrgAdminRequired],
)
def list_organizations(session: SessionDep):
    try:
        return service.list_organizations(session)
    except Exception:
        logger.exception("organization.list_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving organizations.",
        )


@router.patch(
    "/org/{org_id}",
    response_model=Organization,
    dependencies=[OrgAdminRequired],
)
def update_organization(org_id: int, data: OrganizationUpdate, session: SessionDep):
    try:
        updated = service.update_organization(session, org_id, data)
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Organization not found.",
            )
        logger.info(
            "organization.updated org_id=%s",
            org_id,
            extra={"event": "organization.updated", "org_id": org_id},
        )
        return updated
    except HTTPException:
        raise
    except Exception:
        logger.exception("organization.update_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating organization.",
        )


@router.delete(
    "/org/{org_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
def delete_organization(org_id: int, session: SessionDep):
    try:
        deleted = service.delete_organization(session, org_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Organization not found.",
            )
        logger.info(
            "organization.deleted org_id=%s",
            org_id,
            extra={"event": "organization.deleted", "org_id": org_id},
        )
        return None
    except HTTPException:
        raise
    except Exception:
        logger.exception("organization.delete_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting organization.",
        )
