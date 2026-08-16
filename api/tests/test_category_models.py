import pytest
from src.models.Category import Category, CategoryCreate, CategoryUpdate, CategoryResponse
from src.Enums.TicketPriorityEnum import TicketPriorityEnum


class TestCategoryModel:
    def test_category_creation(self):
        """Test Category model instantiation"""
        category = Category(
            id=1,
            serviceID=1,
            parentID=None,
            name="Hardware",
            description="Hardware issues"
        )
        
        assert category.id == 1
        assert category.serviceID == 1
        assert category.parentID is None
        assert category.name == "Hardware"
        assert category.description == "Hardware issues"
        assert category.defaultTicketPriority == TicketPriorityEnum.LOW

    def test_category_with_parent(self):
        """Test Category with parent ID"""
        category = Category(
            id=2,
            serviceID=1,
            parentID=1,
            name="Laptops",
            description="Laptop issues"
        )
        
        assert category.parentID == 1
        assert category.name == "Laptops"

    def test_category_without_description(self):
        """Test Category without description"""
        category = Category(
            serviceID=1,
            name="Software"
        )
        
        assert category.description is None
        assert category.name == "Software"


class TestCategoryCreate:
    def test_category_create_full(self):
        """Test CategoryCreate with all fields"""
        data = CategoryCreate(
            serviceID=1,
            parentID=None,
            name="Hardware",
            description="Hardware related issues",
            defaultTicketPriority=TicketPriorityEnum.HIGH,
        )
        
        assert data.serviceID == 1
        assert data.parentID is None
        assert data.name == "Hardware"
        assert data.description == "Hardware related issues"
        assert data.defaultTicketPriority == TicketPriorityEnum.HIGH

    def test_category_create_minimal(self):
        """Test CategoryCreate with required fields only"""
        data = CategoryCreate(
            serviceID=2,
            name="Software"
        )
        
        assert data.serviceID == 2
        assert data.name == "Software"
        assert data.parentID is None
        assert data.description is None
        assert data.defaultTicketPriority == TicketPriorityEnum.LOW

    def test_category_create_with_parent(self):
        """Test CategoryCreate with parent ID"""
        data = CategoryCreate(
            serviceID=1,
            parentID=5,
            name="Subcategory"
        )
        
        assert data.parentID == 5


class TestCategoryUpdate:
    def test_category_update_all_fields(self):
        """Test CategoryUpdate with all fields"""
        data = CategoryUpdate(
            id=1,
            parentID=2,
            name="Updated Name",
            description="Updated description",
            defaultTicketPriority=TicketPriorityEnum.CRITICAL,
        )
        
        assert data.id == 1
        assert data.parentID == 2
        assert data.name == "Updated Name"
        assert data.description == "Updated description"
        assert data.defaultTicketPriority == TicketPriorityEnum.CRITICAL

    def test_category_update_partial(self):
        """Test CategoryUpdate with partial fields"""
        data = CategoryUpdate(
            id=1,
            name="Only name updated"
        )
        
        assert data.id == 1
        assert data.name == "Only name updated"
        assert data.parentID is None
        assert data.description is None

    def test_category_update_only_id(self):
        """Test CategoryUpdate with only ID"""
        data = CategoryUpdate(id=5)
        
        assert data.id == 5
        assert data.name is None


class TestCategoryResponse:
    def test_category_response(self):
        """Test CategoryResponse model"""
        response = CategoryResponse(
            id=1,
            serviceID=1,
            parentID=None,
            name="Hardware",
            description="Hardware issues"
        )
        
        assert response.id == 1
        assert response.serviceID == 1
        assert response.parentID is None
        assert response.name == "Hardware"
        assert response.description == "Hardware issues"
        assert response.defaultTicketPriority == TicketPriorityEnum.LOW

    def test_category_response_with_parent(self):
        """Test CategoryResponse with parent"""
        response = CategoryResponse(
            id=2,
            serviceID=1,
            parentID=1,
            name="Laptops",
            description="Laptop related"
        )
        
        assert response.parentID == 1
        assert response.name == "Laptops"
