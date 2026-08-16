from dataclasses import dataclass, field
from typing import Any
import time
from src.core.settings  import settings
import jwt
from jwt import PyJWKClient
import os

from src.Enums.RoleEnum import RoleEnum

SYSTEM_ROLES = [RoleEnum.USER, RoleEnum.ORG_ADMIN, RoleEnum.ORG_WORKER]

@dataclass(frozen=True)
class TokenPayload:
    sub: str #userid
    email: str
    username: str
    roles: list[str] = field(default_factory=list)
    raw: dict[str, Any] = field(default_factory=dict)

class JWKSCache:
    """Cache simples do PyJWKClient com TTL."""

    keys: PyJWKClient | None = None   # agora guarda o client, não o dict raw
    fetched_at: float = 0.0
    TTL_SECONDS: int = 600  # 5 minutos

    @classmethod
    def getkeys(cls) -> PyJWKClient:
        now = time.monotonic()
        if not cls.keys or (now - cls.fetched_at) > cls.TTL_SECONDS:
            cls.keys = cls.fetch()
            cls.fetched_at = now
        return cls.keys

    @classmethod
    def fetch(cls) -> PyJWKClient:
        url = (
            f"{settings.KC_BASE_URL_INTERNAL}/realms/{settings.KC_REALM}"
            "/protocol/openid-connect/certs"
        )
        return PyJWKClient(url, cache_keys=True)

IS_PRODUCTION = os.getenv('ENVIRONMENT','development').lower() == 'production'

class KeycloakTokenVerifier:
    """
    Verifica tokens JWT emitidos pelo Keycloak.
    """

    def __init__(self) -> None:
        self.issuer = (
            f"{settings.KC_BASE_URL}/realms/{settings.KC_REALM}"
        )
        if IS_PRODUCTION:
            self._audience = settings.KC_FRONTEND_CLIENT_ID
        else:
            self._audience = None
    def verify(self, token: str) -> TokenPayload:
        """
        Verifica o token e devolve o payload tipado.
        """
        client = JWKSCache.getkeys()

        signing_key = client.get_signing_key_from_jwt(token)

        payload: dict[str, Any] = jwt.decode(
            token,
            signing_key.key,           
            algorithms=["RS256"],
            issuer=self.issuer,
            audience=self._audience,
            options={"verify_aud": True} if self._audience else {"verify_aud": False},
        )
        
        return TokenPayload(
            sub=payload["sub"],
            email=payload.get("email", ""),
            username=payload.get("preferred_username", ""),
            roles=self.extract_roles(payload),
            raw=payload,
            
        )

    @staticmethod
    def extract_roles(payload: dict[str, Any]) -> list[str]:

        roles: set[str] = set()

        realm_roles = payload.get("realm_access", {}).get("roles", [])
        roles.update(realm_roles)

        groups = payload.get("groups", [])
        for g in groups:
            clean = g.lstrip("/")
            if clean and not clean.startswith("default-roles") and clean in SYSTEM_ROLES:
                roles.add(clean)

        return list(roles)


token_verifier = KeycloakTokenVerifier()