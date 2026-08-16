import logging

from fastapi import APIRouter, HTTPException, status

from src.core.deps import OrgAdminRequired, SessionDep
from src.models.sla import SLARuleCreate, SLARuleRead, SLARuleUpdate
from src.services.slaService import SLAService

logger = logging.getLogger(__name__)
router = APIRouter()
sla_service = SLAService()


# ============================================================
# CREATE
# ============================================================

@router.post(
    "/organization/{org_id}/rules",
    response_model=SLARuleRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
    summary="Create an SLA rule",
    description=(
        "Creates an SLA rule for the given organization. "
        "Rules can be scoped at three levels: organization (no serviceID/categoryID), "
        "service (serviceID provided, no categoryID), "
        "or category (both serviceID and categoryID provided). "
        "Only one active rule per combination of (organizationID, serviceID, categoryID, priority) "
        "is allowed. The most specific matching rule is applied to each ticket."
    ),
)
def create_sla_rule(org_id: int, data: SLARuleCreate, session: SessionDep):
    if data.organizationID != org_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="organizationID in body must match org_id in path.",
        )
    try:
        return sla_service.create_rule(session=session, data=data)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except HTTPException:
        raise
    except Exception:
        logger.exception("sla.create_rule_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating SLA rule.",
        )


# ============================================================
# READ
# ============================================================

@router.get(
    "/organization/{org_id}/rules",
    response_model=list[SLARuleRead],
    dependencies=[OrgAdminRequired],
    summary="List SLA rules for an organization",
    description=(
        "Returns all SLA rules for the organization (active and inactive), "
        "ordered from least specific (organization level) to most specific (category level), "
        "then by priority. "
        "Organization-level rules with no serviceID or categoryID act as fallback defaults."
    ),
)
def list_sla_rules(org_id: int, session: SessionDep):
    try:
        return sla_service.get_rules_for_org(session=session, org_id=org_id)
    except Exception:
        logger.exception("sla.list_rules_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving SLA rules.",
        )


@router.get(
    "/organization/{org_id}/rules/{rule_id}",
    response_model=SLARuleRead,
    dependencies=[OrgAdminRequired],
    summary="Get a specific SLA rule",
)
def get_sla_rule(org_id: int, rule_id: int, session: SessionDep):
    try:
        rule = sla_service.get_rule_by_id(session=session, rule_id=rule_id, org_id=org_id)
        if not rule:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SLA rule not found.",
            )
        return rule
    except HTTPException:
        raise
    except Exception:
        logger.exception("sla.get_rule_error rule_id=%s org_id=%s", rule_id, org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving SLA rule.",
        )


# ============================================================
# UPDATE
# ============================================================

@router.patch(
    "/organization/{org_id}/rules/{rule_id}",
    response_model=SLARuleRead,
    dependencies=[OrgAdminRequired],
    summary="Update an SLA rule",
    description=(
        "Updates priority, firstResponseHours, resolutionHours and/or isActive of an SLA rule. "
        "If priority is changed, validates that no other active rule exists for the same scope and priority. "
        "serviceID and categoryID cannot be changed — delete and recreate to change the scope."
    ),
)
def update_sla_rule(org_id: int, rule_id: int, data: SLARuleUpdate, session: SessionDep):
    try:
        updated = sla_service.update_rule(
            session=session, rule_id=rule_id, org_id=org_id, data=data,
        )
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SLA rule not found.",
            )
        return updated
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))
    except HTTPException:
        raise
    except Exception:
        logger.exception("sla.update_rule_error rule_id=%s org_id=%s", rule_id, org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating SLA rule.",
        )


@router.patch(
    "/organization/{org_id}/rules/{rule_id}/deactivate",
    response_model=SLARuleRead,
    dependencies=[OrgAdminRequired],
    summary="Deactivate an SLA rule",
    description=(
        "Marks the rule as inactive. The rule is kept in the database for audit purposes "
        "but is no longer applied to tickets. "
        "Use DELETE to permanently remove the rule."
    ),
)
def deactivate_sla_rule(org_id: int, rule_id: int, session: SessionDep):
    try:
        updated = sla_service.deactivate_rule(
            session=session, rule_id=rule_id, org_id=org_id,
        )
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SLA rule not found.",
            )
        return updated
    except HTTPException:
        raise
    except Exception:
        logger.exception("sla.deactivate_rule_error rule_id=%s org_id=%s", rule_id, org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deactivating SLA rule.",
        )


# ============================================================
# REACTIVATE
# ============================================================

@router.patch(
    "/organization/{org_id}/rules/{rule_id}/reactivate",
    response_model=SLARuleRead,
    dependencies=[OrgAdminRequired],
    summary="Reactivate an SLA rule",
    description=(
        "Reactivates an inactive SLA rule. "
        "Before reactivating, verifies that no other active rule exists "
        "for the same scope (organizationID, serviceID, categoryID) and priority. "
        "If a conflict exists, returns 409 with a descriptive message."
    ),
)
def reactivate_sla_rule(org_id: int, rule_id: int, session: SessionDep):
    try:
        updated = sla_service.reactivate_rule(
            session=session, rule_id=rule_id, org_id=org_id,
        )
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SLA rule not found.",
            )
        return updated
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except HTTPException:
        raise
    except Exception:
        logger.exception("sla.reactivate_rule_error rule_id=%s org_id=%s", rule_id, org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while reactivating SLA rule.",
        )


# ============================================================
# DELETE
# ============================================================

@router.delete(
    "/organization/{org_id}/rules/{rule_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
    summary="Delete an SLA rule",
    description=(
        "Permanently deletes the SLA rule. "
        "Consider using the deactivate endpoint instead to preserve audit history."
    ),
)
def delete_sla_rule(org_id: int, rule_id: int, session: SessionDep):
    try:
        deleted = sla_service.delete_rule(
            session=session, rule_id=rule_id, org_id=org_id,
        )
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SLA rule not found.",
            )
        return None
    except HTTPException:
        raise
    except Exception:
        logger.exception("sla.delete_rule_error rule_id=%s org_id=%s", rule_id, org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting SLA rule.",
        )