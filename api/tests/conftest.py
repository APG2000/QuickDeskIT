"""
Pytest configuration and fixtures for API tests
"""
import sys
from pathlib import Path
import pytest
from unittest.mock import Mock, patch, MagicMock
from fastapi.testclient import TestClient

# Add src to Python path
sys.path.insert(0, str(Path(__file__).parent.parent))


@pytest.fixture
def client():
    """FastAPI test client"""
    from src.main import app
    return TestClient(app)


@pytest.fixture
def mock_admin_token():
    """Mock admin token for Keycloak"""
    return "mock_admin_token_123456"


@pytest.fixture
def mock_user_data():
    """Mock user data for testing"""
    return {
        "username": "testuser",
        "email": "testuser@example.com",
        "firstName": "Test",
        "lastName": "User",
        "enabled": True,
        "emailVerified": False,
        "password": "StrongPassword123!",
        "role": "USER"
    }


@pytest.fixture
def mock_user_response():
    """Mock user response from Keycloak"""
    return {
        "userID": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "username": "testuser",
        "email": "testuser@example.com",
        "firstName": "Test",
        "lastName": "User",
        "enabled": True,
        "emailVerified": False
    }


@pytest.fixture
def mock_keycloak_service():
    """Mock UserService for testing without Keycloak"""
    with patch('src.routers.user.userService') as mock_service:
        yield mock_service

@pytest.fixture
def mock_organization_service(monkeypatch):
    from src.services.organizationService import OrganizationService
    mock = MagicMock(spec=OrganizationService)
    monkeypatch.setattr("src.routers.organization.service", mock)
    return mock

@pytest.fixture
def mock_service_service(monkeypatch):
    from src.services.servicesService import ServicesService
    mock = MagicMock(spec=ServicesService)
    monkeypatch.setattr("src.routers.ServicesControler.serviceService", mock)
    return mock

@pytest.fixture
def mock_category_service(monkeypatch):
    from src.services.categoryService import CategoryService
    mock = MagicMock(spec=CategoryService)
    monkeypatch.setattr("src.routers.CategoryControler.categoryService", mock)
    return mock

@pytest.fixture
def mock_ticket_base_service(monkeypatch):
    from src.services.TicketServices import TicketBaseService
    mock = MagicMock(spec=TicketBaseService)
    monkeypatch.setattr("src.routers.ticket.ticketService", mock)
    return mock

@pytest.fixture
def mock_ticket_assignment_service(monkeypatch):
    from src.services.TicketServices import TicketAssignmentService
    mock = MagicMock(spec=TicketAssignmentService)
    monkeypatch.setattr("src.routers.ticket.assignmentService", mock)
    return mock

@pytest.fixture
def mock_ticket_history_service(monkeypatch):
    from src.services.TicketServices import TicketHistoryService
    mock = MagicMock(spec=TicketHistoryService)
    monkeypatch.setattr("src.routers.ticket.historyService", mock)
    return mock

@pytest.fixture
def mock_session():
    """Mock database session"""
    return MagicMock()
