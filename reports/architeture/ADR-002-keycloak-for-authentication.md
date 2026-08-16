# ADR-002 — Keycloak for Authentication and Identity Management

**Date:** 2026-02-28  
**Author(s):** QuickDesk Team  
**Status:** Accepted  
**Related ADRs:** ADR-001, ADR-003

---

## 1. Context

QuickDesk requires a robust identity layer to manage user authentication, role assignment, and token issuance across three distinct user roles: `USER` (ticket creators), `ORG_WORKER` (support technicians), and `ORG_ADMIN` (organisation administrators).

### System Constraints

- The system must support multiple user roles with different access levels enforced at the API layer.
- Tokens must carry verifiable role claims so the FastAPI backend can enforce RBAC without querying the database on every request.
- The authentication mechanism must be standards-based (OAuth 2.0 / OpenID Connect) to allow future integration with external identity providers.
- User provisioning (create, update, disable) must be manageable by administrators without touching the application database directly.

### Functional Requirements

- User login with username and password.
- JWT access token issuance with embedded role claims.
- Role management by organisation administrators.
- Token refresh without re-authentication.
- Session management (expiry, logout).

### Non-functional Requirements

- Tokens must be verifiable by the API without a round-trip to the identity provider on every request (stateless verification via RS256 JWKS).
- The identity store must be operationally isolated from the application database.
- The solution must be self-hostable — no dependency on a third-party cloud identity service.

---

## 2. Decision

Adopt **Keycloak** as the identity and access management system for QuickDesk.

Scope of this decision:
- All user authentication flows (login, token refresh, logout) are handled by Keycloak.
- JWT access tokens signed with RS256 are issued by Keycloak and verified by the FastAPI backend using PyJWT and JWKS endpoint caching.
- User and role management is performed via the Keycloak Admin API (called by `userService.py`).
- A dedicated Keycloak realm (`QuickDeskIT_REALM`) isolates QuickDesk identities from any other tenants.
- The realm configuration is version-controlled as a JSON export and imported automatically on container startup.

---

## 3. Alternatives Considered

### 3.1 Alternative A — Custom JWT Authentication

**Description:** Implement authentication directly in FastAPI using PyJWT, bcrypt for password hashing, and a `users` table in PostgreSQL.

**Pros:**
- No additional service to deploy and maintain.
- Full control over the token format and claims.

**Cons:**
- Requires implementing password hashing, token rotation, refresh token storage, and session invalidation from scratch.
- No built-in user management UI — admin operations require custom API endpoints.
- Difficult to extend to SSO or external identity providers without a significant rewrite.
- Security responsibility falls entirely on the development team.

**Reason for rejection:** The implementation cost and ongoing security maintenance burden are too high for a small team. Standards-based solutions handle edge cases (token revocation, brute-force protection, MFA) that custom implementations typically miss.

---

### 3.2 Alternative B — Auth0 / Okta (Cloud IdP)

**Description:** Delegate authentication to a managed cloud identity service.

**Pros:**
- Fully managed — no operational overhead for the team.
- Enterprise features (MFA, social login, audit logs) available out of the box.

**Cons:**
- External dependency: system availability depends on the cloud provider.
- Cost scales with the number of users — unsuitable for a self-hosted academic project.
- Data sovereignty: user credentials and tokens leave the system perimeter.
- Harder to control the exact token format and claims.

**Reason for rejection:** The project requires self-hostability and data sovereignty. External cloud dependency conflicts with the deployment model (personal VPS, see ADR-008).

---

### 3.3 Chosen — Keycloak

**Description:** An open-source Identity and Access Management solution supporting OAuth 2.0, OpenID Connect, and SAML.

**Pros:**
- Self-hosted — runs as a Docker container alongside the application.
- Standards-based: OAuth 2.0 and OpenID Connect tokens are verifiable by any compliant library.
- RS256 JWT tokens allow stateless verification in FastAPI via the JWKS endpoint — no database round-trip per request.
- Built-in user management UI (admin console) and Admin REST API for programmatic user provisioning.
- Realm export/import allows version-controlling the entire configuration as a JSON file.
- Supports future extension to MFA, social login, and SSO without application changes.

**Cons:**
- Adds operational complexity: Keycloak requires its own PostgreSQL database and ~512 MB RAM.
- Initial configuration (realm, clients, roles) requires careful setup.
- Startup time is ~60–90 seconds — other services must wait on the healthcheck.

**Reason for selection:** Keycloak provides enterprise-grade identity management with full self-hosting capability, standards compliance, and version-controlled configuration — all requirements the alternatives fail to meet simultaneously.

---

## 4. Consequences

### Positive
- Authentication logic is entirely delegated to Keycloak — the FastAPI backend only verifies tokens, never issues them.
- Role claims (`realm_access.roles`) embedded in the JWT allow stateless RBAC enforcement via FastAPI `Depends` without additional database queries.
- The realm JSON export (`QuickDeskIT_REALM-realm.json`) is committed to Git — the full identity configuration is reproducible from a single `docker compose up`.
- Extending to MFA or external identity providers requires only Keycloak configuration changes, not application code changes.

### Negative
- The stack now has two PostgreSQL instances: one for the application (`postgres_db`) and one for Keycloak (`keycloak-db`).
- Keycloak's slow startup requires careful `depends_on` + healthcheck ordering in Docker Compose.
- The Keycloak backend client secret (`KC_BACKEND_CLIENT_SECRET`) must be rotated manually after production deployment and kept in sync with the API environment.

### Risks
- If the realm JSON is misconfigured (e.g., wrong `redirectUris` for the frontend client), the login flow breaks silently with a generic Keycloak error.
- Token verification depends on the JWKS endpoint — a Keycloak outage makes new logins impossible (existing tokens remain valid until expiry).

### Mitigation Strategies
- Maintain separate realm JSON files for development (localhost URIs) and production (quickdesk.online URIs) — see ADR-008.
- Cache JWKS keys in the FastAPI backend (`JWKSCache` with 5-minute TTL) to reduce Keycloak dependency during normal operation.
- Regenerate and rotate the backend client secret immediately after first production deployment.

---

## 5. Technical Impact

- **Modules affected:** `core/security.py` (token verification), `core/auth.py`, `core/deps.py` (RBAC dependencies), `services/userService.py` (Keycloak Admin API calls).
- **APIs affected:** All authenticated endpoints.
- **Database impact:** Keycloak requires a dedicated PostgreSQL instance (`keycloak-db`).
- **Network impact:** Keycloak exposes port 8080 internally; accessed externally via `auth.quickdesk.online` (Traefik, see ADR-009). The FastAPI backend communicates with Keycloak using an internal Docker network URL (`KC_BASE_URL_INTERNAL=http://keycloak:8080`).
- **Security impact:** RS256 asymmetric key signing — private key held exclusively by Keycloak; FastAPI verifies using the public key from the JWKS endpoint.
- **Deployment impact:** Keycloak container must be healthy before the API container starts. Startup time adds ~90 seconds to the first `docker compose up`.

---

## 6. Compliance with Requirements

- **Authentication:** Fully satisfied — OAuth 2.0 / OpenID Connect login and token refresh.
- **Authorisation:** Role claims in the JWT enable stateless RBAC; three roles (`USER`, `ORG_WORKER`, `ORG_ADMIN`) enforced consistently across all endpoints.
- **Standards compliance:** OpenID Connect and OAuth 2.0 — tokens can be verified by any compliant client library.
- **Self-hostability:** Keycloak runs entirely within the Docker Compose stack on the project VPS.
- **Traceability:** User management operations are performed via the Keycloak Admin API with an audit trail in Keycloak's own logs.

---

## 7. References

- **Related ADRs:** ADR-001 (FastAPI), ADR-003 (PostgreSQL), ADR-008 (Deployment), ADR-009 (Traefik)
- **Design documents:** QuickDesk Architecture Specification
- **External references:** [Keycloak documentation](https://www.keycloak.org/documentation), [PyJWT](https://pyjwt.readthedocs.io)
