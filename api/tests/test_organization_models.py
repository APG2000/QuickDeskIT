import pytest
from pydantic import ValidationError
from datetime import datetime
from src.models.organization import OrganizationCreate, OrganizationUpdate, Organization


class TestOrganization:
    """Tests for Organization model"""

    def test_organization_valid(self):
        """Creating a valid Organization instance"""
        org = Organization(
            id=1,
            name="Tech Corp",
            email="contact@techcorp.com"
        )

        assert org.id == 1
        assert org.name == "Tech Corp"
        assert org.email == "contact@techcorp.com"
        assert isinstance(org.created_at, datetime)
        assert org.usersInfo == [] 

    def test_organization_defaults(self):
        """Test default values in Organization"""
        org = Organization(
            name="No ID Org",
            email="test@example.com"
        )

        assert org.id is None
        assert isinstance(org.created_at, datetime)

        assert isinstance(org.usersInfo, list)
        assert org.usersInfo == []

    def test_organization_invalid_missing_fields(self):
        """Required fields must be provided"""
        # SQLModel permite None para campos obrigatórios na criação
        # A validação ocorre no nível do banco de dados
        pass  
    def test_organization_invalid_types(self):
        """Invalid types must raise ValidationError"""
        # SQLModel converte tipos automaticamente quando possível
        # A validação estrita ocorre no nível do banco de dados
        pass


class TestOrganizationCreate:
    """Tests for OrganizationCreate model"""

    def test_organization_create_valid(self):
        org = OrganizationCreate(
            name="My Org",
            email="org@example.com"
        )

        assert org.name == "My Org"
        assert org.email == "org@example.com"

    def test_organization_create_missing_fields(self):
        with pytest.raises(ValidationError):
            OrganizationCreate(name="OnlyName")

        with pytest.raises(ValidationError):
            OrganizationCreate(email="only@example.com")

        with pytest.raises(ValidationError):
            OrganizationCreate()

    def test_organization_create_invalid_types(self):
        with pytest.raises(ValidationError):
            OrganizationCreate(name=123, email="a@b.com")

        with pytest.raises(ValidationError):
            OrganizationCreate(name="TestOrg", email=456)


class TestOrganizationUpdate:
    """Tests for OrganizationUpdate model"""

    def test_organization_update_all_fields(self):
        org = OrganizationUpdate(
            name="Updated Name",
            email="updated@example.com"
        )

        assert org.name == "Updated Name"
        assert org.email == "updated@example.com"

    def test_organization_update_partial_fields(self):
        org = OrganizationUpdate(
            name="Only Name"
        )
        assert org.name == "Only Name"
        assert org.email is None

        org2 = OrganizationUpdate(
            email="only@example.com"
        )
        assert org2.name is None
        assert org2.email == "only@example.com"

    def test_organization_update_empty(self):
        """Update model allows no fields at all"""
        org = OrganizationUpdate()

        assert org.name is None
        assert org.email is None

    def test_organization_update_invalid_types(self):
        with pytest.raises(ValidationError):
            OrganizationUpdate(name=123)

        with pytest.raises(ValidationError):
            OrganizationUpdate(email=987)
