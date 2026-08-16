"""
Integration tests for main FastAPI application
"""
import pytest
from fastapi.testclient import TestClient
from src.main import app


class TestMainApp:
    """Tests for main application"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
    def test_app_title(self):
        """Test app has correct title"""
        assert app.title == "QuickDesk API"
    
    def test_app_openapi_url(self):
        """Test OpenAPI URL is correct"""
        assert app.openapi_url == "/openapi.json"
    
    def test_app_docs_url(self):
        """Test docs URL is correct"""
        assert app.docs_url == "/api/docs"
    
    def test_health_endpoint(self, client):
        """Test health check endpoint"""
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}
    
    def test_openapi_schema(self, client):
        """Test OpenAPI schema is accessible"""
        response = client.get("/openapi.json")
        assert response.status_code == 200
        schema = response.json()
        assert "openapi" in schema
        assert schema["info"]["title"] == "QuickDesk API"
    
    def test_cors_headers(self, client):
        """Test CORS headers are present"""
        response = client.options(
            "/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET"
            }
        )
        assert response.status_code == 200
