import logging
import re

from fastapi import APIRouter, HTTPException
from src.models.role import Role
from src.services.roleServices import RoleService
from src.core.deps import (
    SessionDep,
    CurrentUser,
    AuthenticatedUser,
    OrgAdminRequired,
    StaffRequired,
    AnyRoleRequired,
)

logger = logging.getLogger(__name__)
router = APIRouter()
roleService = RoleService()


@router.get("/all", response_model=list[Role], dependencies=[OrgAdminRequired])
def get_all_roles():
    try:
        return roleService.get_all_roles()
    except Exception:
        logger.exception("role.list_error")
        raise HTTPException(status_code=500, detail="Internal server error while retrieving roles.")
