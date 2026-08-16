import pytest
from fastapi import status
from src.models.organization import Organization


class TestCreateOrganization:
    def test_create_organization_success(self, client, mock_organization_service):
        payload = {
            "name": "Org Test",
            "email": "org@test.com"
        }

        expected = Organization(
            id=1,
            name="Org Test",
            email="org@test.com"
        )

        mock_organization_service.create_organization.return_value = expected

        response = client.post("/api/organizations/create", json=payload)

        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == "Org Test"
        assert response.json()["email"] == "org@test.com"
        mock_organization_service.create_organization.assert_called_once()

    def test_create_organization_failure(self, client, mock_organization_service):
        mock_organization_service.create_organization.side_effect = Exception("DB error")

        response = client.post("/api/organizations/create", json={
            "name": "Fail Org",
            "email": "fail@org.com"
        })

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "DB error" in response.json()["detail"]


class TestGetOrganization:
    def test_get_organization_success(self, client, mock_organization_service):
        org = Organization(
            id=1,
            name="My Org",
            email="org@mail.com"
        )

        mock_organization_service.get_organization.return_value = org

        response = client.get("/api/organizations/org/1")

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == 1
        assert response.json()["name"] == "My Org"
        mock_organization_service.get_organization.assert_called_once()

    def test_get_organization_not_found(self, client, mock_organization_service):
        mock_organization_service.get_organization.return_value = None

        response = client.get("/api/organizations/org/99")

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Organization not found"


class TestListOrganizations:
    def test_list_organizations(self, client, mock_organization_service):
        orgs = [
            Organization(id=1, name="Org1", email="1@org.com"),
            Organization(id=2, name="Org2", email="2@org.com")
        ]

        mock_organization_service.list_organizations.return_value = orgs

        response = client.get("/api/organizations/all")

        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 2
        mock_organization_service.list_organizations.assert_called_once()


class TestUpdateOrganization:
    def test_update_organization_success(self, client, mock_organization_service):
        updated = Organization(
            id=1,
            name="Updated Org",
            email="org@mail.com"
        )

        mock_organization_service.update_organization.return_value = updated

        response = client.patch("/api/organizations/org/1", json={
            "name": "Updated Org"
        })

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "Updated Org"
        mock_organization_service.update_organization.assert_called_once()

    def test_update_organization_not_found(self, client, mock_organization_service):
        mock_organization_service.update_organization.return_value = None

        response = client.patch("/api/organizations/org/99", json={
            "name": "None"
        })

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Organization not found"


class TestDeleteOrganization:
    def test_delete_organization_success(self, client, mock_organization_service):
        mock_organization_service.delete_organization.return_value = True

        response = client.delete("/api/organizations/org/1")

        assert response.status_code == status.HTTP_204_NO_CONTENT
        mock_organization_service.delete_organization.assert_called_once()

    def test_delete_organization_not_found(self, client, mock_organization_service):
        mock_organization_service.delete_organization.return_value = False

        response = client.delete("/api/organizations/org/99")

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "Organization not found"
