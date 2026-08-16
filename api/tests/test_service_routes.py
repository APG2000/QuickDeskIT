import pytest
from fastapi import status
from datetime import datetime
from unittest.mock import ANY
from src.models.Services import Service, FullServiceResponse
from src.models.Category import CategoryResponse


class TestCreateService:
    def test_create_service_success(self, client, mock_service_service):
        """Test successful service creation"""
        payload = {
            "name": "IT Support",
            "description": "Technical support services",
            "organizationID": 1
        }
        
        expected = Service(
            id=1,
            name="IT Support",
            description="Technical support services",
            organizationID=1,
            createdAt=datetime.now()
        )
        
        mock_service_service.create_service.return_value = expected
        
        response = client.post("/api/services/create_service", json=payload)
        
        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == "IT Support"
        assert response.json()["description"] == "Technical support services"
        assert response.json()["organizationID"] == 1
        mock_service_service.create_service.assert_called_once()

    def test_create_service_without_description(self, client, mock_service_service):
        """Test service creation without description"""
        payload = {
            "name": "Cloud Services",
            "organizationID": 2
        }
        
        expected = Service(
            id=2,
            name="Cloud Services",
            description=None,
            organizationID=2,
            createdAt=datetime.now()
        )
        
        mock_service_service.create_service.return_value = expected
        
        response = client.post("/api/services/create_service", json=payload)
        
        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == "Cloud Services"
        assert response.json()["organizationID"] == 2

    def test_create_service_failure(self, client, mock_service_service):
        """Test service creation failure"""
        mock_service_service.create_service.return_value = None
        
        response = client.post("/api/services/create_service", json={
            "name": "Failed Service",
            "organizationID": 1
        })
        
        assert response.status_code == status.HTTP_409_CONFLICT
        assert response.json()["detail"] == "Failed to create service"


class TestGetServiceById:
    def test_get_service_success(self, client, mock_service_service):
        """Test successfully retrieving a service by ID"""
        expected = Service(
            id=1,
            name="IT Support",
            description="Tech support",
            organizationID=1,
            createdAt=datetime.now()
        )
        expected.categories = []
        
        mock_service_service.get_service.return_value = expected
        
        response = client.get("/api/services/get_service_by_id/1")
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == 1
        assert response.json()["name"] == "IT Support"
        assert "categories" in response.json()
        mock_service_service.get_service.assert_called_once()

    def test_get_service_with_categories(self, client, mock_service_service):
        """Test retrieving a service with categories"""
        from src.models.Category import Category
        
        srv = Service(
            id=1,
            name="IT Support",
            description="Tech support",
            organizationID=1,
            createdAt=datetime.now()
        )
        
        # Mock categories relationship
        cat = Category(
            id=1,
            serviceID=1,
            parentID=None,
            name='Hardware',
            description='Hardware issues'
        )
        srv.categories = [cat]
        
        mock_service_service.get_service.return_value = srv
        
        response = client.get("/api/services/get_service_by_id/1")
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == 1
        assert len(response.json()["categories"]) == 1

    def test_get_service_not_found(self, client, mock_service_service):
        """Test retrieving a non-existing service"""
        mock_service_service.get_service.return_value = None
        
        response = client.get("/api/services/get_service_by_id/999")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Service not found"


class TestListServices:
    def test_list_services_empty(self, client, mock_service_service):
        """Test listing services when none exist"""
        mock_service_service.list_services.return_value = []
        
        response = client.get("/api/services/list_all_Services_in_db")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 0
        mock_service_service.list_services.assert_called_once()

    def test_list_services(self, client, mock_service_service):
        """Test listing all services"""
        srv1 = Service(
            id=1,
            name="IT Support",
            organizationID=1,
            createdAt=datetime.now()
        )
        srv1.categories = []
        
        srv2 = Service(
            id=2,
            name="Cloud Services",
            organizationID=1,
            createdAt=datetime.now()
        )
        srv2.categories = []
        
        mock_service_service.list_services.return_value = [srv1, srv2]
        
        response = client.get("/api/services/list_all_Services_in_db")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 2
        assert response.json()[0]["name"] == "IT Support"
        assert response.json()[1]["name"] == "Cloud Services"

    def test_list_services_with_categories(self, client, mock_service_service):
        """Test listing services with categories"""
        from src.models.Category import Category
        
        srv = Service(
            id=1,
            name="IT Support",
            organizationID=1,
            createdAt=datetime.now()
        )
        
        cat1 = Category(
            id=1,
            serviceID=1,
            parentID=None,
            name='Hardware',
            description='Hardware issues'
        )
        cat2 = Category(
            id=2,
            serviceID=1,
            parentID=1,
            name='Laptops',
            description='Laptop issues'
        )
        srv.categories = [cat1, cat2]
        
        mock_service_service.list_services.return_value = [srv]
        
        response = client.get("/api/services/list_all_Services_in_db")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 1
        assert len(response.json()[0]["categories"]) == 2


class TestUpdateService:
    def test_update_service_success(self, client, mock_service_service):
        """Test successfully updating a service"""
        updated = Service(
            id=1,
            name="Updated Service",
            description="Updated description",
            organizationID=1,
            createdAt=datetime.now()
        )
        
        mock_service_service.update_service.return_value = updated
        
        response = client.put("/api/services/update_service/1", json={
            "name": "Updated Service",
            "description": "Updated description"
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "Updated Service"
        assert response.json()["description"] == "Updated description"
        mock_service_service.update_service.assert_called_once()

    def test_update_service_partial(self, client, mock_service_service):
        """Test partial update (only name)"""
        updated = Service(
            id=1,
            name="New Name",
            description="Old description",
            organizationID=1,
            createdAt=datetime.now()
        )
        
        mock_service_service.update_service.return_value = updated
        
        response = client.put("/api/services/update_service/1", json={
            "name": "New Name"
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "New Name"

    def test_update_service_not_found(self, client, mock_service_service):
        """Test updating a non-existing service"""
        mock_service_service.update_service.return_value = None
        
        response = client.put("/api/services/update_service/999", json={
            "name": "Does not matter"
        })
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Service not found"


class TestDeleteService:
    def test_delete_service_success(self, client, mock_service_service):
        """Test successfully deleting a service"""
        mock_service_service.delete_service.return_value = True
        
        response = client.delete("/api/services/delete_service/1")
        
        assert response.status_code == status.HTTP_204_NO_CONTENT
        mock_service_service.delete_service.assert_called_once_with(
            session=ANY,
            service_id=1
        )

    def test_delete_service_not_found(self, client, mock_service_service):
        """Test deleting a non-existing service"""
        mock_service_service.delete_service.return_value = False
        
        response = client.delete("/api/services/delete_service/999")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Service not found"
