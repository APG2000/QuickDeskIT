import pytest
from unittest.mock import Mock, MagicMock, patch
from sqlalchemy.exc import NoResultFound
from src.services.categoryService import CategoryService
from src.models.Category import Category, CategoryCreate, CategoryUpdate, CategoryResponse, FullCategoryResponse
from src.Enums.TicketPriorityEnum import TicketPriorityEnum


@pytest.fixture
def service():
    return CategoryService()


@pytest.fixture
def mock_db():
    return Mock()


class TestCreateCategory:
    def test_create_category_success(self, service, mock_db):
        """Test successful category creation"""
        data = CategoryCreate(
            serviceID=1,
            parentID=None,
            name="Hardware",
            description="Hardware issues"
        )
        
        # Mock CategoryResponse.from_orm
        with patch('src.services.categoryService.CategoryResponse') as mock_response:
            mock_response.from_orm.return_value = CategoryResponse(
                id=1,
                serviceID=1,
                parentID=None,
                name="Hardware",
                description="Hardware issues"
            )
            
            result = service.create_category(session=mock_db, data=data)
            
            assert result is not None
            assert isinstance(result, CategoryResponse)
            added_category = mock_db.add.call_args.args[0]
            assert added_category.defaultTicketPriority == TicketPriorityEnum.LOW
            mock_db.add.assert_called_once()
            mock_db.commit.assert_called_once()

    def test_create_category_with_parent(self, service, mock_db):
        """Test category creation with parent"""
        data = CategoryCreate(
            serviceID=1,
            parentID=5,
            name="Laptops",
            description="Laptop issues"
        )
        
        with patch('src.services.categoryService.CategoryResponse') as mock_response:
            mock_response.from_orm.return_value = CategoryResponse(
                id=2,
                serviceID=1,
                parentID=5,
                name="Laptops",
                description="Laptop issues"
            )
            
            result = service.create_category(session=mock_db, data=data)
            
            assert result is not None
            mock_db.add.assert_called_once()

    def test_create_category_failure(self, service, mock_db):
        """Test category creation failure"""
        mock_db.commit.side_effect = Exception("DB error")
        
        data = CategoryCreate(
            serviceID=1,
            name="Hardware"
        )
        
        result = service.create_category(session=mock_db, data=data)
        
        assert result is None


class TestUpdateCategory:
    def test_update_category_success(self, service, mock_db):
        """Test successful category update"""
        category = Category(
            id=1,
            serviceID=1,
            name="Old Name",
            description="Old description"
        )
        
        exec_mock = Mock()
        exec_mock.one.return_value = category
        exec_mock.first.return_value = None
        mock_db.exec.return_value = exec_mock
        
        data = CategoryUpdate(
            id=1,
            name="New Name",
            description="New description",
            defaultTicketPriority=TicketPriorityEnum.HIGH,
        )
        
        result = service.update_category(session=mock_db, data=data)
        
        assert result is not None
        assert isinstance(result, CategoryResponse)
        assert category.defaultTicketPriority == TicketPriorityEnum.HIGH
        mock_db.add.assert_called_once()
        mock_db.commit.assert_called_once()

    def test_update_category_keeps_priority_low_when_category_has_children(self, service, mock_db):
        """Test non-leaf categories cannot receive an effective default priority"""
        category = Category(
            id=1,
            serviceID=1,
            name="Parent",
            description="Parent category",
            defaultTicketPriority=TicketPriorityEnum.LOW,
        )

        category_exec = Mock()
        category_exec.one.return_value = category
        children_exec = Mock()
        children_exec.first.return_value = 2
        mock_db.exec.side_effect = [category_exec, children_exec]

        data = CategoryUpdate(
            id=1,
            defaultTicketPriority=TicketPriorityEnum.CRITICAL,
        )

        result = service.update_category(session=mock_db, data=data)

        assert result is not None
        assert category.defaultTicketPriority == TicketPriorityEnum.LOW

    def test_create_child_category_resets_parent_priority(self, service, mock_db):
        """Test a category that becomes a parent loses leaf-only priority"""
        parent = Category(
            id=1,
            serviceID=1,
            name="Parent",
            defaultTicketPriority=TicketPriorityEnum.HIGH,
        )
        mock_db.get.return_value = parent

        data = CategoryCreate(
            serviceID=1,
            parentID=1,
            name="Child",
            defaultTicketPriority=TicketPriorityEnum.CRITICAL,
        )

        with patch('src.services.categoryService.CategoryResponse') as mock_response:
            mock_response.from_orm.return_value = CategoryResponse(
                id=2,
                serviceID=1,
                parentID=1,
                name="Child",
                defaultTicketPriority=TicketPriorityEnum.CRITICAL,
            )

            result = service.create_category(session=mock_db, data=data)

        assert result is not None
        assert parent.defaultTicketPriority == TicketPriorityEnum.LOW

    def test_update_category_partial(self, service, mock_db):
        """Test partial category update"""
        category = Category(
            id=1,
            serviceID=1,
            name="Old Name",
            description="Keep this"
        )
        
        exec_mock = Mock()
        exec_mock.one.return_value = category
        mock_db.exec.return_value = exec_mock
        
        data = CategoryUpdate(
            id=1,
            name="New Name"
        )
        
        result = service.update_category(session=mock_db, data=data)
        
        assert result is not None
        mock_db.commit.assert_called_once()

    def test_update_category_not_found(self, service, mock_db):
        """Test updating non-existing category"""
        exec_mock = Mock()
        exec_mock.one.side_effect = NoResultFound()
        mock_db.exec.return_value = exec_mock
        
        data = CategoryUpdate(id=999, name="Does not matter")
        result = service.update_category(session=mock_db, data=data)
        
        assert result is None


class TestGetCategory:
    def test_get_category_found(self, service, mock_db):
        """Test retrieving existing category"""
        category = Category(
            id=1,
            serviceID=1,
            name="Hardware",
            description="Hardware issues",
            children=[],
            parent=None
        )
        
        exec_mock = Mock()
        exec_mock.one.return_value = category
        mock_db.exec.return_value = exec_mock
        
        result = service.get_category(session=mock_db, category_id=1)
        
        assert result is not None
        assert isinstance(result, FullCategoryResponse)

    def test_get_category_not_found(self, service, mock_db):
        """Test retrieving non-existing category"""
        exec_mock = Mock()
        exec_mock.one.side_effect = NoResultFound()
        mock_db.exec.return_value = exec_mock
        
        result = service.get_category(session=mock_db, category_id=999)
        
        assert result is None


class TestGetCategoriesByServiceId:
    def test_get_categories_by_service_id(self, service, mock_db):
        """Test retrieving categories by service ID"""
        categories = [
            Category(id=1, serviceID=1, name="Hardware"),
            Category(id=2, serviceID=1, name="Software")
        ]
        
        exec_mock = Mock()
        exec_mock.all.return_value = categories
        mock_db.exec.return_value = exec_mock
        
        result = service.get_categories_by_service_id(session=mock_db, service_id=1)
        
        assert len(result) == 2
        assert all(isinstance(cat, CategoryResponse) for cat in result)

    def test_get_categories_by_service_id_empty(self, service, mock_db):
        """Test retrieving categories when none exist"""
        exec_mock = Mock()
        exec_mock.all.return_value = []
        mock_db.exec.return_value = exec_mock
        
        result = service.get_categories_by_service_id(session=mock_db, service_id=999)
        
        assert len(result) == 0


class TestGetCategoriesByParentId:
    def test_get_categories_by_parent_id(self, service, mock_db):
        """Test retrieving categories by parent ID"""
        categories = [
            Category(id=2, serviceID=1, parentID=1, name="Laptops"),
            Category(id=3, serviceID=1, parentID=1, name="Desktops")
        ]
        
        exec_mock = Mock()
        exec_mock.all.return_value = categories
        mock_db.exec.return_value = exec_mock
        
        result = service.get_categories_by_parent_id(session=mock_db, parent_id=1)
        
        assert len(result) == 2
        assert all(isinstance(cat, CategoryResponse) for cat in result)

    def test_get_categories_by_parent_id_empty(self, service, mock_db):
        """Test retrieving subcategories when none exist"""
        exec_mock = Mock()
        exec_mock.all.return_value = []
        mock_db.exec.return_value = exec_mock
        
        result = service.get_categories_by_parent_id(session=mock_db, parent_id=999)
        
        assert len(result) == 0


class TestGetAllCategories:
    def test_get_all_categories(self, service, mock_db):
        """Test retrieving all categories"""
        categories = [
            Category(id=1, serviceID=1, name="Hardware", children=[], parent=None),
            Category(id=2, serviceID=1, name="Software", children=[], parent=None),
            Category(id=3, serviceID=2, name="Network", children=[], parent=None)
        ]
        
        exec_mock = Mock()
        exec_mock.all.return_value = categories
        mock_db.exec.return_value = exec_mock
        
        result = service.get_all_categories(session=mock_db)
        
        assert len(result) == 3
        assert all(isinstance(cat, FullCategoryResponse) for cat in result)

    def test_get_all_categories_empty(self, service, mock_db):
        """Test retrieving all categories when none exist"""
        exec_mock = Mock()
        exec_mock.all.return_value = []
        mock_db.exec.return_value = exec_mock
        
        result = service.get_all_categories(session=mock_db)
        
        assert len(result) == 0
