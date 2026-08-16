import pytest
from unittest.mock import Mock, MagicMock
from datetime import datetime
from src.services.servicesService import ServicesService
from src.models.Services import Service, ServiceCreate, ServiceUpdate


@pytest.fixture
def service():
    return ServicesService()


@pytest.fixture
def mock_db():
    return Mock()


class TestCreateService:
    def test_create_service_success(self, service, mock_db):
        """Test successful service creation"""
        data = ServiceCreate(
            name="IT Support",
            description="Technical support",
            organizationID=1
        )
        
        result = service.create_service(mock_db, data)
        
        assert isinstance(result, Service)
        assert result.name == "IT Support"
        assert result.description == "Technical support"
        assert result.organizationID == 1
        
        mock_db.add.assert_called_once_with(result)
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once_with(result)

    def test_create_service_without_description(self, service, mock_db):
        """Test service creation without description"""
        data = ServiceCreate(
            name="Cloud Services",
            organizationID=2
        )
        
        result = service.create_service(mock_db, data)
        
        assert result.name == "Cloud Services"
        assert result.description is None
        assert result.organizationID == 2

    def test_create_service_failure(self, service, mock_db):
        """Test DB failure during service creation"""
        mock_db.commit.side_effect = Exception("DB error")
        
        data = ServiceCreate(
            name="Test Service",
            organizationID=1
        )
        
        with pytest.raises(Exception) as exc:
            service.create_service(mock_db, data)
        
        assert "Failed to create service" in str(exc.value)
        mock_db.rollback.assert_called_once()
        mock_db.refresh.assert_not_called()


class TestGetService:
    def test_get_service_found(self, service, mock_db):
        """Test retrieving a service that exists"""
        srv = Service(
            id=1,
            organizationID=1,
            name="IT Support",
            description="Tech support",
            createdAt=datetime.now()
        )
        
        exec_mock = Mock()
        exec_mock.first.return_value = srv
        mock_db.exec.return_value = exec_mock
        
        result = service.get_service(mock_db, 1)
        
        assert result is not None
        assert result.id == 1
        assert result.name == "IT Support"
        mock_db.exec.assert_called_once()

    def test_get_service_not_found(self, service, mock_db):
        """Test retrieving a service that does NOT exist"""
        exec_mock = Mock()
        exec_mock.first.return_value = None
        mock_db.exec.return_value = exec_mock
        
        result = service.get_service(mock_db, 999)
        
        assert result is None
        mock_db.exec.assert_called_once()


class TestListServices:
    def test_list_services(self, service, mock_db):
        """Test listing all services"""
        services_list = [
            Service(id=1, organizationID=1, name="IT Support", createdAt=datetime.now()),
            Service(id=2, organizationID=1, name="Cloud Services", createdAt=datetime.now())
        ]
        
        exec_mock = Mock()
        exec_mock.all.return_value = services_list
        mock_db.exec.return_value = exec_mock
        
        result = service.list_services(mock_db)
        
        assert len(result) == 2
        assert result[0].name == "IT Support"
        assert result[1].name == "Cloud Services"
        mock_db.exec.assert_called_once()

    def test_list_services_empty(self, service, mock_db):
        """Test listing services when none exist"""
        exec_mock = Mock()
        exec_mock.all.return_value = []
        mock_db.exec.return_value = exec_mock
        
        result = service.list_services(mock_db)
        
        assert len(result) == 0
        mock_db.exec.assert_called_once()


class TestUpdateService:
    def test_update_service_success(self, service, mock_db):
        """Test successfully updating an existing service"""
        srv = Service(
            id=1,
            organizationID=1,
            name="Old Name",
            description="Old description",
            createdAt=datetime.now()
        )
        mock_db.get.return_value = srv
        
        data = ServiceUpdate(
            id=1,
            name="New Name",
            description="New description"
        )
        
        result = service.update_service(mock_db, 1, data)
        
        assert result.name == "New Name"
        assert result.description == "New description"
        mock_db.add.assert_called_once_with(srv)
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once_with(srv)

    def test_update_service_partial(self, service, mock_db):
        """Test partial update (only name)"""
        srv = Service(
            id=1,
            organizationID=1,
            name="Old Name",
            description="Keep this",
            createdAt=datetime.now()
        )
        mock_db.get.return_value = srv
        
        data = ServiceUpdate(
            name="Updated Name"
        )
        
        result = service.update_service(mock_db, 1, data)
        
        assert result.name == "Updated Name"
        assert result.description == "Keep this"

    def test_update_service_not_found(self, service, mock_db):
        """Test updating a service that does NOT exist"""
        mock_db.get.return_value = None
        
        data = ServiceUpdate(name="Does not matter")
        result = service.update_service(mock_db, 999, data)
        
        assert result is None
        mock_db.commit.assert_not_called()

    def test_update_service_failure(self, service, mock_db):
        """Test DB error during update"""
        srv = Service(
            id=1,
            organizationID=1,
            name="Service",
            createdAt=datetime.now()
        )
        mock_db.get.return_value = srv
        mock_db.commit.side_effect = Exception("DB error")
        
        data = ServiceUpdate(name="New")
        
        with pytest.raises(Exception) as exc:
            service.update_service(mock_db, 1, data)
        
        assert "Failed to update service" in str(exc.value)
        mock_db.rollback.assert_called_once()
        mock_db.refresh.assert_not_called()


class TestDeleteService:
    def test_delete_service_success(self, service, mock_db):
        """Test successful service deletion"""
        srv = Service(
            id=1,
            organizationID=1,
            name="Service",
            createdAt=datetime.now()
        )
        mock_db.get.return_value = srv
        
        result = service.delete_service(mock_db, 1)
        
        assert result is True
        mock_db.delete.assert_called_once_with(srv)
        mock_db.commit.assert_called_once()

    def test_delete_service_not_found(self, service, mock_db):
        """Test deletion of non-existing service"""
        mock_db.get.return_value = None
        
        result = service.delete_service(mock_db, 999)
        
        assert result is False
        mock_db.delete.assert_not_called()
        mock_db.commit.assert_not_called()

    def test_delete_service_failure(self, service, mock_db):
        """Test DB error during deletion"""
        srv = Service(
            id=1,
            organizationID=1,
            name="Service",
            createdAt=datetime.now()
        )
        mock_db.get.return_value = srv
        mock_db.commit.side_effect = Exception("DB error")
        
        with pytest.raises(Exception) as exc:
            service.delete_service(mock_db, 1)
        
        assert "Failed to delete service" in str(exc.value)
        mock_db.rollback.assert_called_once()
