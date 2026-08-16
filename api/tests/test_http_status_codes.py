"""
  201 Created       — successful POST that creates a resource
  204 No Content    — successful DELETE (no body)
  400 Bad Request   — malformed request that cannot be parsed
  401 Unauthorized  — missing or invalid Bearer token
  403 Forbidden     — authenticated but insufficient role/ownership
  404 Not Found     — resource does not exist
  409 Conflict      — resource conflict (e.g. duplicate)
  422 Unprocessable — invalid format / Pydantic validation failure
  500 Server Error  — unexpected internal error (safe message to client)
"""
import pytest
from uuid import uuid4
from datetime import datetime, timezone
from unittest.mock import MagicMock, patch
from fastapi import status

from src.models.Category import CategoryResponse, FullCategoryResponse
from src.models.Services import ServiceResponse, FullServiceResponse
from src.models.organization import Organization, OrganizationResponse
from src.models.user import UserResponse
from src.Enums.RoleEnum import RoleEnum



@pytest.fixture
def _user_response():
    return UserResponse(
        userID=str(uuid4()),
        username="testuser",
        email="test@example.com",
        firstName="Test",
        lastName="User",
        enabled=True,
        emailVerified=False,
    )


@pytest.fixture
def _category_response():
    return CategoryResponse(id=1, serviceID=1, parentID=None, name="Hardware", description=None)


@pytest.fixture
def _full_category():
    return FullCategoryResponse(
        id=1, serviceID=1, parentID=None, name="Hardware", description=None, children=[]
    )


@pytest.fixture
def _org():
    return Organization(id=1, name="Acme Corp", email="admin@acme.com")


@pytest.fixture
def _org_response():
    return OrganizationResponse(id=1, name="Acme Corp", email="admin@acme.com")


# ─────────────────────────────────────────────────────────────────────────────
# 1. AUTH — 401 / 403
# ─────────────────────────────────────────────────────────────────────────────

class TestAuthStatusCodes:
    """Validates authentication/authorization response codes."""

    def test_missing_token_returns_401_not_403(self, client):
        """No Bearer token → 401 Unauthorized (not 403 Forbidden)."""
        r = client.get("/api/tickets/get/1")
        assert r.status_code == status.HTTP_401_UNAUTHORIZED

    def test_401_does_not_expose_exception_details(self, client):
        """401 detail must NOT reveal internal class names or stack traces."""
        r = client.get("/api/tickets/get/1")
        detail = r.json().get("detail", "")
        for forbidden in ("Error", "Exception", "Traceback", "expired", "jwt"):
            assert forbidden.lower() not in detail.lower(), (
                f"401 detail exposed internal info: '{detail}'"
            )

    def test_401_has_www_authenticate_header(self, client):
        """401 must include WWW-Authenticate: Bearer header per RFC 6750."""
        r = client.get("/api/tickets/get/1")
        assert "www-authenticate" in {k.lower() for k in r.headers}


# ─────────────────────────────────────────────────────────────────────────────
# 2. GLOBAL ERROR HANDLER
# ─────────────────────────────────────────────────────────────────────────────

class TestGlobalErrorHandler:
    """Validates that unhandled exceptions return safe 500 responses."""

    def test_unhandled_exception_returns_500(self, client, mock_ticket_base_service):
        """RuntimeError in service layer → 500, not an unformatted crash."""
        mock_ticket_base_service.create_ticket.side_effect = RuntimeError("DB connection lost")
        uid = str(uuid4())
        r = client.post("/api/tickets/create", json={
            "organizationID": 1, "serviceID": 1, "formID": "f",
            "formSubmissionID": "s", "userID": uid, "categoryID": 1,
        })
        assert r.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "detail" in r.json()

    def test_500_does_not_leak_internal_message(self, client, mock_ticket_base_service):
        """500 body must not contain internal error message."""
        secret = "SELECT password FROM users WHERE 1=1"
        mock_ticket_base_service.create_ticket.side_effect = RuntimeError(secret)
        uid = str(uuid4())
        r = client.post("/api/tickets/create", json={
            "organizationID": 1, "serviceID": 1, "formID": "f",
            "formSubmissionID": "s", "userID": uid, "categoryID": 1,
        })
        assert r.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert secret not in r.json().get("detail", "")

    def test_validation_error_returns_422(self, client):
        """Invalid request body (missing required fields) → 422."""
        r = client.post("/api/tickets/create", json={"bad_field": "value"})
        assert r.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
        assert "detail" in r.json()


# ─────────────────────────────────────────────────────────────────────────────
# 3. CATEGORIES
# ─────────────────────────────────────────────────────────────────────────────

class TestCategoryStatusCodes:

    # ── POST /create ──────────────────────────────────────────────────────────

    def test_create_returns_201(self, client, mock_category_service, _category_response):
        mock_category_service.create_category.return_value = _category_response
        r = client.post("/api/categories/create", json={"serviceID": 1, "name": "Hardware"})
        assert r.status_code == status.HTTP_201_CREATED

    def test_create_failure_returns_500_not_409(self, client, mock_category_service):
        """Service returning None is an internal failure → 500, not 409 Conflict."""
        mock_category_service.create_category.return_value = None
        r = client.post("/api/categories/create", json={"serviceID": 1, "name": "X"})
        assert r.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR

    # ── GET /{id} ─────────────────────────────────────────────────────────────

    def test_get_by_id_returns_200(self, client, mock_category_service, _full_category):
        mock_category_service.get_category.return_value = _full_category
        r = client.get("/api/categories/1")
        assert r.status_code == status.HTTP_200_OK

    def test_get_by_id_not_found_returns_404(self, client, mock_category_service):
        mock_category_service.get_category.return_value = None
        r = client.get("/api/categories/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND

    # ── GET /all ─────────────────────────────────────────────────────────────

    def test_list_empty_returns_200_not_404(self, client, mock_category_service):
        """Empty list MUST return 200 [], not 404."""
        mock_category_service.get_all_categories.return_value = []
        r = client.get("/api/categories/all")
        assert r.status_code == status.HTTP_200_OK
        assert r.json() == []

    # ── GET /service/{id} ────────────────────────────────────────────────────

    def test_list_by_service_empty_returns_200(self, client, mock_category_service):
        mock_category_service.get_categories_by_service_id.return_value = []
        r = client.get("/api/categories/service/99")
        assert r.status_code == status.HTTP_200_OK
        assert r.json() == []

    # ── GET /category/parent_id/{id} ─────────────────────────────────────────

    def test_list_by_parent_empty_returns_200(self, client, mock_category_service):
        mock_category_service.get_categories_by_parent_id.return_value = []
        r = client.get("/api/categories/category/parent_id/99")
        assert r.status_code == status.HTTP_200_OK
        assert r.json() == []

    # ── PUT /update ───────────────────────────────────────────────────────────

    def test_update_returns_200(self, client, mock_category_service, _category_response):
        mock_category_service.update_category.return_value = _category_response
        r = client.put("/api/categories/update", json={"id": 1, "name": "Updated"})
        assert r.status_code == status.HTTP_200_OK

    def test_update_not_found_returns_404(self, client, mock_category_service):
        mock_category_service.update_category.return_value = None
        r = client.put("/api/categories/update", json={"id": 999, "name": "X"})
        assert r.status_code == status.HTTP_404_NOT_FOUND

    # ── DELETE /delete/{id} ───────────────────────────────────────────────────

    def test_delete_returns_204_no_body(self, client, mock_category_service):
        mock_category_service.delete_category.return_value = True
        r = client.delete("/api/categories/delete/1")
        assert r.status_code == status.HTTP_204_NO_CONTENT
        assert r.content == b""  # 204 must have NO body

    def test_delete_not_found_returns_404(self, client, mock_category_service):
        mock_category_service.delete_category.return_value = None
        r = client.delete("/api/categories/delete/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND


# ─────────────────────────────────────────────────────────────────────────────
# 4. SERVICES
# ─────────────────────────────────────────────────────────────────────────────

class TestServiceStatusCodes:

    def test_create_returns_201(self, client, mock_service_service):
        from src.models.Services import Service
        from datetime import datetime, timezone
        svc = Service(id=1, name="IT Support", organizationID=1, createdAt=datetime.now())
        svc.categories = []
        mock_service_service.create_service.return_value = svc
        r = client.post("/api/services/create", json={"name": "IT Support", "organizationID": 1})
        assert r.status_code == status.HTTP_201_CREATED

    def test_create_failure_returns_500_not_409(self, client, mock_service_service):
        mock_service_service.create_service.return_value = None
        r = client.post("/api/services/create", json={"name": "X", "organizationID": 1})
        assert r.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR

    def test_list_by_org_empty_returns_200(self, client, mock_service_service):
        mock_service_service.list_services.return_value = []
        r = client.get("/api/services/org/1/all")
        assert r.status_code == status.HTTP_200_OK
        assert r.json() == []

    def test_get_not_found_returns_404(self, client, mock_service_service):
        mock_service_service.get_service.return_value = None
        r = client.get("/api/services/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_update_not_found_returns_404(self, client, mock_service_service):
        mock_service_service.update_service.return_value = None
        r = client.put("/api/services/update/999", json={"name": "X"})
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_delete_returns_204_no_body(self, client, mock_service_service):
        mock_service_service.delete_service.return_value = True
        r = client.delete("/api/services/delete_service/1")
        assert r.status_code == status.HTTP_204_NO_CONTENT
        assert r.content == b""

    def test_delete_not_found_returns_404(self, client, mock_service_service):
        mock_service_service.delete_service.return_value = False
        r = client.delete("/api/services/delete_service/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND


# ─────────────────────────────────────────────────────────────────────────────
# 5. ORGANIZATIONS
# ─────────────────────────────────────────────────────────────────────────────

class TestOrganizationStatusCodes:

    def test_create_returns_201(self, client, mock_organization_service, _org):
        mock_organization_service.create_organization.return_value = _org
        r = client.post("/api/organizations/create", json={"name": "Acme", "email": "a@b.com"})
        assert r.status_code == status.HTTP_201_CREATED

    def test_create_conflict_returns_409(self, client, mock_organization_service):
        """ValueError from service (duplicate name) → 409 Conflict."""
        mock_organization_service.create_organization.side_effect = ValueError("Duplicate name")
        r = client.post("/api/organizations/create", json={"name": "Acme", "email": "a@b.com"})
        assert r.status_code == status.HTTP_409_CONFLICT

    def test_create_unexpected_error_returns_500_not_400(self, client, mock_organization_service):
        """RuntimeError (DB down etc.) → 500, not 400."""
        mock_organization_service.create_organization.side_effect = RuntimeError("DB down")
        r = client.post("/api/organizations/create", json={"name": "Acme", "email": "a@b.com"})
        assert r.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR

    def test_get_not_found_returns_404(self, client, mock_organization_service):
        mock_organization_service.get_organization.return_value = None
        r = client.get("/api/organizations/org/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_update_not_found_returns_404(self, client, mock_organization_service):
        mock_organization_service.update_organization.return_value = None
        r = client.patch("/api/organizations/org/999", json={"name": "X"})
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_delete_returns_204_no_body(self, client, mock_organization_service):
        mock_organization_service.delete_organization.return_value = True
        r = client.delete("/api/organizations/org/1")
        assert r.status_code == status.HTTP_204_NO_CONTENT
        assert r.content == b""

    def test_delete_not_found_returns_404(self, client, mock_organization_service):
        mock_organization_service.delete_organization.return_value = None
        r = client.delete("/api/organizations/org/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND


# ─────────────────────────────────────────────────────────────────────────────
# 6. USERS
# ─────────────────────────────────────────────────────────────────────────────

class TestUserStatusCodes:

    def test_create_returns_201(self, client, mock_keycloak_service, _user_response):
        mock_keycloak_service.create_user_in_keycloak.return_value = _user_response
        r = client.post("/api/users/create", json={
            "username": "u", "email": "u@e.com", "firstName": "F",
            "lastName": "L", "enabled": True, "emailVerified": False,
            "password": "Pass123!", "role": "USER",
        })
        assert r.status_code == status.HTTP_201_CREATED

    def test_create_failure_returns_409(self, client, mock_keycloak_service):
        mock_keycloak_service.create_user_in_keycloak.return_value = None
        r = client.post("/api/users/create", json={
            "username": "u", "email": "u@e.com", "firstName": "F",
            "lastName": "L", "enabled": True, "emailVerified": False,
            "password": "Pass123!", "role": "USER",
        })
        assert r.status_code == status.HTTP_409_CONFLICT

    def test_delete_returns_204_no_body(self, client, mock_keycloak_service):
        """Critical: DELETE must return 204 with NO body, not an HTTPException object."""
        uid = str(uuid4())
        mock_keycloak_service.delete_user_in_keycloak.return_value = True
        mock_keycloak_service.delete_user_in_database.return_value = True
        r = client.delete(f"/api/users/delete/{uid}")
        assert r.status_code == status.HTTP_204_NO_CONTENT
        assert r.content == b""

    def test_delete_keycloak_not_found_returns_404(self, client, mock_keycloak_service):
        uid = str(uuid4())
        mock_keycloak_service.delete_user_in_keycloak.return_value = None
        r = client.delete(f"/api/users/delete/{uid}")
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_get_invalid_uuid_returns_422_not_400(self, client):
        """Invalid UUID format → 422 Unprocessable Entity, NOT 400 Bad Request."""
        r = client.get("/api/users/not-a-uuid-at-all")
        assert r.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    def test_get_valid_uuid_not_found_returns_404(self, client, mock_keycloak_service):
        uid = str(uuid4())
        mock_keycloak_service.get_user_from_keycloak.return_value = None
        r = client.get(f"/api/users/{uid}")
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_get_role_not_found_preserved_as_404_not_500(self, client, mock_keycloak_service):
        """
        Critical: the outer except must NOT swallow an inner HTTPException(404) and
        convert it to 500. The 404 must be preserved.
        """
        uid = str(uuid4())
        mock_keycloak_service.get_user_role_from_keycloak_by_user_id.return_value = None
        r = client.get(f"/api/users/{uid}/role")
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_update_role_invalid_role_returns_422(self, client):
        uid = str(uuid4())
        r = client.put(f"/api/users/update/role/{uid}/NONEXISTENT_ROLE")
        assert r.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    def test_update_role_invalid_uuid_returns_422(self, client):
        r = client.put("/api/users/update/role/bad-uuid/USER")
        assert r.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    def test_missing_required_fields_returns_422(self, client):
        r = client.post("/api/users/create", json={"username": "only"})
        assert r.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY


# ─────────────────────────────────────────────────────────────────────────────
# 7. TICKETS
# ─────────────────────────────────────────────────────────────────────────────

class TestTicketStatusCodes:

    def test_create_returns_201(self, client, mock_ticket_base_service):
        from src.models.Ticket import TicketRead
        from src.Enums.TicketStatusEnum import TicketStatusEnum
        from src.Enums.TicketPriorityEnum import TicketPriorityEnum
        uid = uuid4()
        mock_ticket_base_service.create_ticket.return_value = TicketRead(
            id=1, organizationID=1, serviceID=1, formID="f", formSubmissionID="s",
            userID=uid, assignedTo=None, ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.LOW, categoryID=1, createdAt=datetime.now(timezone.utc)
        )
        r = client.post("/api/tickets/create", json={
            "organizationID": 1, "serviceID": 1, "formID": "f",
            "formSubmissionID": "s", "userID": str(uid), "categoryID": 1,
        })
        assert r.status_code == status.HTTP_201_CREATED

    def test_get_not_found_returns_404(self, client, mock_ticket_base_service):
        mock_ticket_base_service.get_ticket_by_id.return_value = None
        r = client.get("/api/tickets/get/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_assign_put_returns_200_not_201(self, client, mock_ticket_assignment_service):
        """PUT /assign must return 200, not 201. PUT is idempotent."""
        from src.models.Ticket import TicketAssignmentRead
        aid = uuid4()
        mock_ticket_assignment_service.assign_ticket.return_value = TicketAssignmentRead(
            id=1, ticketId=1, assignedTo=aid, assignedAt=datetime.now(timezone.utc)
        )
        r = client.put("/api/tickets/assign", json={"ticketId": 1, "assignedTo": str(aid)})
        assert r.status_code == status.HTTP_200_OK

    def test_log_history_returns_201(self, client, mock_ticket_history_service):
        from src.models.Ticket import TicketHistoryRead
        from src.Enums.TicketChangesEnum import TicketChangesEnum
        uid = uuid4()
        mock_ticket_history_service.log_ticket_change.return_value = TicketHistoryRead(
            id=1, ticketId=1, changedBy=uid,
            changeType=TicketChangesEnum.STATUS_CHANGED,
            oldValue="OPEN", newValue="IN_PROGRESS", changedAt=datetime.now(timezone.utc)
        )
        r = client.post("/api/tickets/history/log", json={
            "ticketId": 1, "changedBy": str(uid),
            "changeType": "STATUS_CHANGED", "oldValue": "OPEN", "newValue": "IN_PROGRESS"
        })
        assert r.status_code == status.HTTP_201_CREATED

    def test_history_invalid_change_type_returns_400(self, client, mock_ticket_history_service):
        r = client.get("/api/tickets/1/history/INVALID_CHANGE_TYPE")
        assert r.status_code == status.HTTP_400_BAD_REQUEST
        assert "Invalid change type" in r.json().get("detail", "")

    def test_update_priority_not_found_returns_404(self, client, mock_ticket_base_service):
        """Service returning None on mutation → 404 (not 400)."""
        mock_ticket_base_service.update_ticket_priority.return_value = None
        uid = uuid4()
        r = client.put("/api/tickets/999/priority", json={
            "new_priority": "HIGH", "changed_by": str(uid)
        })
        assert r.status_code == status.HTTP_404_NOT_FOUND

    def test_update_status_not_found_returns_404(self, client, mock_ticket_base_service):
        mock_ticket_base_service.update_ticket_status.return_value = None
        uid = uuid4()
        r = client.put("/api/tickets/999/status", json={
            "new_status": "IN_PROGRESS", "changed_by": str(uid)
        })
        assert r.status_code == status.HTTP_404_NOT_FOUND


# ─────────────────────────────────────────────────────────────────────────────
# 8. RESPONSE BODY CONSISTENCY
# ─────────────────────────────────────────────────────────────────────────────

class TestResponseBodyConsistency:
    """Validates that error responses always use the {detail: ...} schema."""

    def test_404_has_detail_key(self, client, mock_category_service):
        mock_category_service.get_category.return_value = None
        r = client.get("/api/categories/999")
        assert r.status_code == status.HTTP_404_NOT_FOUND
        body = r.json()
        assert "detail" in body
        assert isinstance(body["detail"], str)

    def test_422_has_detail_key(self, client):
        r = client.post("/api/tickets/create", json={})
        assert r.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
        assert "detail" in r.json()

    def test_500_has_detail_key(self, client, mock_ticket_base_service):
        mock_ticket_base_service.create_ticket.side_effect = RuntimeError("boom")
        uid = str(uuid4())
        r = client.post("/api/tickets/create", json={
            "organizationID": 1, "serviceID": 1, "formID": "f",
            "formSubmissionID": "s", "userID": uid, "categoryID": 1,
        })
        assert r.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        body = r.json()
        assert "detail" in body
        assert isinstance(body["detail"], str)

    def test_204_delete_has_no_body(self, client, mock_organization_service):
        mock_organization_service.delete_organization.return_value = True
        r = client.delete("/api/organizations/org/1")
        assert r.status_code == status.HTTP_204_NO_CONTENT
        assert r.content == b""