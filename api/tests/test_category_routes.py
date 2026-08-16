import pytest
from fastapi import status
from src.models.Category import Category, CategoryResponse, FullCategoryResponse


class TestCreateCategory:
    def test_create_category_success(self, client, mock_category_service):
        """Test successful category creation"""
        payload = {
            "serviceID": 1,
            "parentID": None,
            "name": "Hardware",
            "description": "Hardware issues"
        }
        
        expected = CategoryResponse(
            id=1,
            serviceID=1,
            parentID=None,
            name="Hardware",
            description="Hardware issues"
        )
        
        mock_category_service.create_category.return_value = expected
        
        response = client.post("/api/categories/create_category", json=payload)
        
        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == "Hardware"
        assert response.json()["serviceID"] == 1
        mock_category_service.create_category.assert_called_once()

    def test_create_category_with_parent(self, client, mock_category_service):
        """Test category creation with parent"""
        payload = {
            "serviceID": 1,
            "parentID": 5,
            "name": "Laptops"
        }
        
        expected = CategoryResponse(
            id=2,
            serviceID=1,
            parentID=5,
            name="Laptops",
            description=None
        )
        
        mock_category_service.create_category.return_value = expected
        
        response = client.post("/api/categories/create_category", json=payload)
        
        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["parentID"] == 5

    def test_create_category_failure(self, client, mock_category_service):
        """Test category creation failure"""
        mock_category_service.create_category.return_value = None
        
        response = client.post("/api/categories/create_category", json={
            "serviceID": 1,
            "name": "Failed Category"
        })
        
        assert response.status_code == status.HTTP_409_CONFLICT
        assert response.json()["detail"] == "Failed to create category"


class TestUpdateCategory:
    def test_update_category_success(self, client, mock_category_service):
        """Test successful category update"""
        expected = CategoryResponse(
            id=1,
            serviceID=1,
            parentID=None,
            name="Updated Name",
            description="Updated description"
        )
        
        mock_category_service.update_category.return_value = expected
        
        response = client.put("/api/categories/update_category", json={
            "id": 1,
            "name": "Updated Name",
            "description": "Updated description"
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "Updated Name"
        mock_category_service.update_category.assert_called_once()

    def test_update_category_not_found(self, client, mock_category_service):
        """Test updating non-existing category"""
        mock_category_service.update_category.return_value = None
        
        response = client.put("/api/categories/update_category", json={
            "id": 999,
            "name": "Does not matter"
        })
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Category not found"


class TestGetCategoryById:
    def test_get_category_success(self, client, mock_category_service):
        """Test successfully retrieving a category"""
        expected = FullCategoryResponse(
            id=1,
            serviceID=1,
            parentID=None,
            name="Hardware",
            description="Hardware issues",
            children=[]
        )
        
        mock_category_service.get_category.return_value = expected
        
        response = client.get("/api/categories/get_category_by_id/1")
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == 1
        assert response.json()["name"] == "Hardware"

    def test_get_category_not_found(self, client, mock_category_service):
        """Test retrieving non-existing category"""
        mock_category_service.get_category.return_value = None
        
        response = client.get("/api/categories/get_category_by_id/999")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Category not found"


class TestGetCategoriesByServiceId:
    def test_get_categories_by_service_id(self, client, mock_category_service):
        """Test retrieving categories by service ID"""
        categories = [
            CategoryResponse(id=1, serviceID=1, name="Hardware", description=None, parentID=None),
            CategoryResponse(id=2, serviceID=1, name="Software", description=None, parentID=None)
        ]
        
        mock_category_service.get_categories_by_service_id.return_value = categories
        
        response = client.get("/api/categories/get_categories_by_service_id/1")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 2
        assert response.json()[0]["name"] == "Hardware"

    def test_get_categories_by_service_id_not_found(self, client, mock_category_service):
        """Test retrieving categories when none exist for service"""
        mock_category_service.get_categories_by_service_id.return_value = []
        
        response = client.get("/api/categories/get_categories_by_service_id/999")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "No categories found for the given service ID"


class TestGetCategoriesByParentId:
    def test_get_categories_by_parent_id(self, client, mock_category_service):
        """Test retrieving categories by parent ID"""
        categories = [
            CategoryResponse(id=2, serviceID=1, parentID=1, name="Laptops", description=None),
            CategoryResponse(id=3, serviceID=1, parentID=1, name="Desktops", description=None)
        ]
        
        mock_category_service.get_categories_by_parent_id.return_value = categories
        
        response = client.get("/api/categories/get_categories_by_parent_id/1")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 2
        assert response.json()[0]["parentID"] == 1

    def test_get_categories_by_parent_id_not_found(self, client, mock_category_service):
        """Test retrieving subcategories when none exist"""
        mock_category_service.get_categories_by_parent_id.return_value = []
        
        response = client.get("/api/categories/get_categories_by_parent_id/999")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "No categories found for the given parent ID"


class TestGetAllCategories:
    def test_get_all_categories(self, client, mock_category_service):
        """Test retrieving all categories"""
        categories = [
            FullCategoryResponse(id=1, serviceID=1, name="Hardware", description=None, parentID=None, children=[]),
            FullCategoryResponse(id=2, serviceID=1, name="Software", description=None, parentID=None, children=[]),
            FullCategoryResponse(id=3, serviceID=2, name="Network", description=None, parentID=None, children=[])
        ]
        
        mock_category_service.get_all_categories.return_value = categories
        
        response = client.get("/api/categories/categories")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 3

    def test_get_all_categories_not_found(self, client, mock_category_service):
        """Test retrieving all categories when none exist"""
        mock_category_service.get_all_categories.return_value = []
        
        response = client.get("/api/categories/categories")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "No categories found"
