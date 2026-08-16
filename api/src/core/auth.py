from typing import Annotated
import logging
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from src.core.security import TokenPayload, token_verifier
from src.Enums.RoleEnum import RoleEnum

logger = logging.getLogger(__name__)

bearer_scheme = HTTPBearer(auto_error=True)

def get_current_user(credentials: Annotated[HTTPAuthorizationCredentials, Depends(bearer_scheme)]) -> TokenPayload:
    try:
        return token_verifier.verify(credentials.credentials)
    except Exception as e:
        # Log do erro para debug
        
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Could not validate credentials",   # expõe o erro no response body
            headers={"WWW-Authenticate": "Bearer"},
        ) from e

CurrentUser = Annotated[TokenPayload, Depends(get_current_user)]


def require_roles(*required_roles: RoleEnum):

    def check(user: CurrentUser) -> TokenPayload:
        if not any(role in user.roles for role in required_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return user

    return Depends(check)


AuthenticatedUser = Depends(get_current_user)

OrgAdminRequired = require_roles(RoleEnum.ORG_ADMIN)

StaffRequired = require_roles(
    RoleEnum.ORG_WORKER,
    RoleEnum.ORG_ADMIN,
)

AnyRoleRequired = require_roles(
    RoleEnum.USER,
    RoleEnum.ORG_WORKER,
    RoleEnum.ORG_ADMIN,
)