import pytest
from unittest.mock import Mock
from src.services.organizationService import OrganizationService
from src.models.organization import Organization, OrganizationCreate, OrganizationUpdate


@pytest.fixture
def service():
    return OrganizationService()


@pytest.fixture
def mock_db():
    return Mock()

def test_create_organization_success(service, mock_db):
    """Test successful creation of organization"""
    data = OrganizationCreate(name="Org Name", email="org@example.com")
    
    # Mock para verificar email existente (retorna None = não existe)
    exec_mock_check = Mock()
    exec_mock_check.first.return_value = None
    
    # Configure mock_db.exec para retornar o mock de verificação
    mock_db.exec.return_value = exec_mock_check
    
    result = service.create_organization(mock_db, data)

    assert isinstance(result, Organization)
    assert result.name == "Org Name"
    assert result.email == "org@example.com"

    mock_db.add.assert_called_once_with(result)
    mock_db.commit.assert_called_once()
    mock_db.refresh.assert_called_once_with(result)


def test_create_organization_failure(service, mock_db):
    """Test DB failure during organization creation"""
    # Mock para verificar email existente (retorna None = não existe)
    exec_mock_check = Mock()
    exec_mock_check.first.return_value = None
    mock_db.exec.return_value = exec_mock_check
    
    mock_db.commit.side_effect = Exception("DB error")

    data = OrganizationCreate(name="Test", email="test@example.com")

    with pytest.raises(Exception) as exc:
        service.create_organization(mock_db, data)

    assert "DB error" in str(exc.value)

    mock_db.add.assert_called_once()
    mock_db.refresh.assert_not_called()



def test_get_organization_found(service, mock_db):
    """Test retrieving an organization that exists"""
    org = Organization(id=1, name="Org", email="a@b.com")
    
    exec_mock = Mock()
    exec_mock.first.return_value = org
    mock_db.exec.return_value = exec_mock

    result = service.get_organization(mock_db, 1)

    assert result is not None
    assert result.id == 1
    assert mock_db.exec.called


def test_get_organization_not_found(service, mock_db):
    """Test retrieving an organization that does NOT exist"""
    exec_mock = Mock()
    exec_mock.first.return_value = None
    mock_db.exec.return_value = exec_mock

    result = service.get_organization(mock_db, 1)

    assert result is None
    assert mock_db.exec.called


def test_list_organizations(service, mock_db):
    """Test listing all organizations"""
    organizations = [
        Organization(id=1, name="A", email="a@a.com"),
        Organization(id=2, name="B", email="b@b.com")
    ]

    exec_mock = Mock()
    exec_mock.all.return_value = organizations
    mock_db.exec.return_value = exec_mock

    result = service.list_organizations(mock_db)

    assert len(result) == 2
    assert result[0].name == "A"
    assert mock_db.exec.called


def test_update_organization_success(service, mock_db):
    """Test successfully updating an existing organization"""
    org = Organization(id=1, name="Old", email="old@example.com")
    mock_db.get.return_value = org

    data = OrganizationUpdate(name="New Name", email="new@example.com")

    result = service.update_organization(mock_db, 1, data)

    assert result.name == "New Name"
    assert result.email == "new@example.com"

    mock_db.commit.assert_called_once()
    mock_db.refresh.assert_called_once_with(org)


def test_update_organization_not_found(service, mock_db):
    """Test updating an organization that does NOT exist"""
    mock_db.get.return_value = None

    result = service.update_organization(mock_db, 1, OrganizationUpdate(name="X"))

    assert result is None
    mock_db.commit.assert_not_called()


def test_update_organization_failure(service, mock_db):
    """Test DB error during update"""
    org = Organization(id=1, name="Old", email="old@example.com")
    mock_db.get.return_value = org
    mock_db.commit.side_effect = Exception("DB error")

    with pytest.raises(Exception) as exc:
        service.update_organization(mock_db, 1, OrganizationUpdate(name="New"))

    assert "DB error" in str(exc.value)
    mock_db.refresh.assert_not_called()


def test_delete_organization_success(service, mock_db):
    """Test successful delete"""
    org = Organization(id=1, name="Org", email="org@x.com")
    mock_db.get.return_value = org

    result = service.delete_organization(mock_db, 1)

    assert result is True
    mock_db.delete.assert_called_once_with(org)
    mock_db.commit.assert_called_once()


def test_delete_organization_not_found(service, mock_db):
    """Test deletion of non-existing org"""
    mock_db.get.return_value = None

    result = service.delete_organization(mock_db, 1)

    assert result is False
    mock_db.delete.assert_not_called()
    mock_db.commit.assert_not_called()


def test_delete_organization_failure(service, mock_db):
    """Test DB error during delete"""
    org = Organization(id=1, name="Org", email="org@x.com")
    mock_db.get.return_value = org
    mock_db.commit.side_effect = Exception("DB error")

    with pytest.raises(Exception) as exc:
        service.delete_organization(mock_db, 1)

    assert "DB error" in str(exc.value)
    mock_db.refresh.assert_not_called()
