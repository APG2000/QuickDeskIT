from collections.abc import Generator
from typing import Annotated, Any
from fastapi import Depends
from sqlmodel import Session
from src.core.mongo import mongo_db
from src.core.db import engine
from src.core.auth import (
    get_current_user,
    require_roles,
    CurrentUser,
    AuthenticatedUser,
    OrgAdminRequired,
    StaffRequired,
    AnyRoleRequired,
)

from src.core.security import TokenPayload
from src.core.ownership import (
    is_staff,
    is_admin,
    is_worker,
    assert_ticket_participant,
    get_ticket_or_403,
    assert_self_or_staff,
    assert_self_or_admin,
    assert_sender_is_self,
    assert_assignment_access,
)



def get_db() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_db)]


async def get_mongo_db():
    return mongo_db

MongoDep = Annotated[Any, Depends(get_mongo_db)]


__all__ = [
    # DB
    "SessionDep",
    "MongoDep",
    "get_db",
    "get_mongo_db",
    # Auth
    "get_current_user",
    "require_roles",
    "CurrentUser",
    "TokenPayload",
    "AuthenticatedUser",
    "OrgAdminRequired",
    "StaffRequired",
    "AnyRoleRequired",
    # Ownership
    "is_staff", 
    "is_admin", 
    "is_worker",
    "assert_ticket_participant", 
    "get_ticket_or_403",
    "assert_self_or_staff", 
    "assert_self_or_admin",
    "assert_sender_is_self", 
    "assert_assignment_access",
]
