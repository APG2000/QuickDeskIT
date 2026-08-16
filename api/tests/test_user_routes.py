"""
Unit tests for user router endpoints
"""
import pytest
from fastapi import status
from src.models.user import UserResponse


class TestCreateUser:
    """Tests for POST /api/users/create_user endpoint"""
    
    def test_create_user_success(self, client, mock_keycloak_service, mock_user_data):
        """Test successful user creation"""
        # Arrange
        expected_response = UserResponse(
            userID="a1b2c3d4-e5f6-7890-abcd-ef1234567890",
            username=mock_user_data["username"],
            email=mock_user_data["email"],
            firstName=mock_user_data["firstName"],
            lastName=mock_user_data["lastName"],
            enabled=mock_user_data["enabled"],
            emailVerified=mock_user_data["emailVerified"]
        )
        mock_keycloak_service.create_user_in_keycloak.return_value = expected_response
        
        # Act
        response = client.post("/api/users/create_user", json=mock_user_data)
        
        # Assert
        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["username"] == mock_user_data["username"]
        assert response.json()["email"] == mock_user_data["email"]
        assert response.json()["userID"] == "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
        mock_keycloak_service.create_user_in_keycloak.assert_called_once()
    
    def test_create_user_failure(self, client, mock_keycloak_service, mock_user_data):
        """Test user creation failure"""
        # Arrange
        mock_keycloak_service.create_user_in_keycloak.return_value = None
        
        # Act
        response = client.post("/api/users/create_user", json=mock_user_data)
        
        # Assert
        assert response.status_code == status.HTTP_409_CONFLICT
        assert response.json()["detail"] == "Failed to create user"
    
    def test_create_user_missing_required_fields(self, client):
        """Test user creation with missing required fields"""
        # Arrange
        incomplete_data = {
            "username": "testuser",
            "email": "test@example.com"
            # Missing firstName, lastName, password
        }
        
        # Act
        response = client.post("/api/users/create_user", json=incomplete_data)
        
        # Assert
        assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY


class TestUpdateUser:
    """Tests for PUT /api/users/update_user endpoint"""
    
    def test_update_user_success(self, client, mock_keycloak_service):
        """Test successful user update"""
        # Arrange
        update_data = {
            "userId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
            "email": "newemail@example.com",
            "firstName": "NewName"
        }
        expected_response = UserResponse(
            userID="a1b2c3d4-e5f6-7890-abcd-ef1234567890",
            username="testuser",
            email="newemail@example.com",
            firstName="NewName",
            lastName="User",
            enabled=True,
            emailVerified=False
        )
        mock_keycloak_service.update_user_in_keycloak.return_value = expected_response
        
        # Act
        response = client.put("/api/users/update_user", json=update_data)
        
        # Assert
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["email"] == "newemail@example.com"
        assert response.json()["firstName"] == "NewName"
        mock_keycloak_service.update_user_in_keycloak.assert_called_once()
    
    def test_update_user_not_found(self, client, mock_keycloak_service):
        """Test updating non-existent user"""
        # Arrange
        update_data = {
            "userId": "non-existent-user",
            "email": "test@example.com"
        }
        mock_keycloak_service.update_user_in_keycloak.return_value = None
        
        # Act
        response = client.put("/api/users/update_user", json=update_data)
        
        # Assert
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "User not found"


class TestGetUserById:
    """Tests for GET /api/users/get_user_by_id/{user_id} endpoint"""
    
    def test_get_user_success(self, client, mock_keycloak_service, mock_user_response):
        """Test successful user retrieval"""
        # Arrange
        user_id = "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
        expected_response = UserResponse(**mock_user_response)
        mock_keycloak_service.get_user_from_keycloak.return_value = expected_response
        
        # Act
        response = client.get(f"/api/users/get_user_by_id/{user_id}")
        
        # Assert
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["userID"] == user_id
        assert response.json()["username"] == "testuser"
        mock_keycloak_service.get_user_from_keycloak.assert_called_once_with(user_id=user_id)
    
    def test_get_user_not_found(self, client, mock_keycloak_service):
        """Test retrieving non-existent user"""
        # Arrange
        user_id = "99999999-9999-9999-9999-999999999999"
        mock_keycloak_service.get_user_from_keycloak.return_value = None
        
        # Act
        response = client.get(f"/api/users/get_user_by_id/{user_id}")
        
        # Assert
        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert response.json()["detail"] == "User not found"


class TestHealthCheck:
    """Tests for health check endpoint"""
    
    def test_health_check(self, client):
        """Test health check endpoint"""
        # Act
        response = client.get("/health")
        
        # Assert
        assert response.status_code == status.HTTP_200_OK
        assert response.json() == {"status": "ok"}
