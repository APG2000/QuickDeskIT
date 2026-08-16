import pytest
from datetime import datetime, timezone
from src.models.Services import Service, ServiceCreate, ServiceUpdate, ServiceResponse, FullServiceResponse
from src.models.Category import CategoryResponse


class TestServiceModel:
    def test_service_creation(self):
        """Test Service model instantiation"""
        service = Service(
            id=1,
            organizationID=1,
            name="IT Support",
            description="Technical support services",
            createdAt=datetime.now(timezone.utc)
        )
        
        assert service.id == 1
        assert service.organizationID == 1
        assert service.name == "IT Support"
        assert service.description == "Technical support services"
        assert isinstance(service.createdAt, datetime)

    def test_service_with_optional_fields(self):
        """Test Service with None description"""
        service = Service(
            organizationID=1,
            name="IT Support"
        )
        
        assert service.description is None
        assert service.id is None  # Auto-generated


class TestServiceCreate:
    def test_service_create_with_description(self):
        """Test ServiceCreate with all fields"""
        data = ServiceCreate(
            name="Cloud Services",
            description="Cloud infrastructure support",
            organizationID=1
        )
        
        assert data.name == "Cloud Services"
        assert data.description == "Cloud infrastructure support"
        assert data.organizationID == 1

    def test_service_create_without_description(self):
        """Test ServiceCreate without optional description"""
        data = ServiceCreate(
            name="Cloud Services",
            organizationID=1
        )
        
        assert data.name == "Cloud Services"
        assert data.description is None
        assert data.organizationID == 1


class TestServiceUpdate:
    def test_service_update_all_fields(self):
        """Test ServiceUpdate with all fields"""
        data = ServiceUpdate(
            name="Updated Service",
            description="Updated description"
        )
        
        assert data.name == "Updated Service"
        assert data.description == "Updated description"

    def test_service_update_partial(self):
        """Test ServiceUpdate with partial fields"""
        data = ServiceUpdate(
            name="Only name updated"
        )
        
        assert data.name == "Only name updated"
        assert data.description is None


class TestServiceResponse:
    def test_service_response(self):
        """Test ServiceResponse model"""
        response = ServiceResponse(
            id=1,
            organizationID=1,
            name="IT Support",
            description="Support services",
            createdAt=datetime.now(timezone.utc)
        )
        
        assert response.id == 1
        assert response.organizationID == 1
        assert response.name == "IT Support"
        assert response.description == "Support services"
        assert isinstance(response.createdAt, datetime)


class TestFullServiceResponse:
    def test_full_service_response_with_categories(self):
        """Test FullServiceResponse with categories"""
        categories = [
            CategoryResponse(
                id=1,
                serviceID=1,
                parentID=None,
                name="Hardware",
                description="Hardware issues"
            ),
            CategoryResponse(
                id=2,
                serviceID=1,
                parentID=1,
                name="Laptops",
                description="Laptop related issues"
            )
        ]
        
        response = FullServiceResponse(
            id=1,
            organizationID=1,
            name="IT Support",
            description="Support services",
            createdAt=datetime.now(timezone.utc),
            categories=categories
        )
        
        assert response.id == 1
        assert response.organizationID == 1
        assert response.name == "IT Support"
        assert len(response.categories) == 2
        assert response.categories[0].name == "Hardware"
        assert response.categories[1].parentID == 1

    def test_full_service_response_without_categories(self):
        """Test FullServiceResponse with empty categories"""
        response = FullServiceResponse(
            id=1,
            organizationID=1,
            name="IT Support",
            description="Support services",
            createdAt=datetime.now(timezone.utc),
            categories=[]
        )
        
        assert response.id == 1
        assert len(response.categories) == 0
