"""
Unit tests for UserService class
"""
import pytest
from unittest.mock import Mock, patch, MagicMock
from uuid import uuid4
from src.services.userService import UserService
from src.models.user import UserCreate, UserUpdate, UserResponse, UserInfo


@pytest.fixture
def user_service():
    """Create UserService instance for testing"""
    return UserService()


class TestCreateUserInDatabase:
    """Tests for create_user_in_database"""

    def test_create_user_in_database_success(self, user_service):
        """Test successful creation of UserInfo in the database"""

        mock_db = Mock()
        user_uuid = uuid4()
        organization_id = 42

        result = user_service.create_user_in_database(
            session=mock_db,
            organization_id=organization_id,
            user_uuid=user_uuid
        )

        assert isinstance(result, UserInfo)
        assert result.id == user_uuid
        assert result.organization_id == organization_id

        mock_db.add.assert_called_once_with(result)
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once_with(result)

    def test_create_user_in_database_failure(self, user_service):
        """Test DB exception during user creation"""

        mock_db = Mock()
        mock_db.commit.side_effect = Exception("DB error")

        user_uuid = uuid4()

        with pytest.raises(Exception) as exc:
            user_service.create_user_in_database(
                session=mock_db,
                organization_id=1,
                user_uuid=user_uuid
            )

        assert "DB error" in str(exc.value)

        mock_db.add.assert_called_once()
        mock_db.refresh.assert_not_called()

class TestUserService:
    """Tests for UserService class"""
    
    @pytest.fixture
    def mock_requests(self):
        """Mock requests module"""
        with patch('src.services.userService.requests') as mock:
            yield mock
    
    def test_get_admin_token_success(self, user_service, mock_requests):
        """Test successful admin token retrieval"""
        # Arrange
        mock_response = Mock()
        mock_response.json.return_value = {"access_token": "admin_token_123"}
        mock_requests.post.return_value = mock_response
        
        # Act
        token = user_service._get_admin_token()
        
        # Assert
        assert token == "admin_token_123"
        mock_requests.post.assert_called_once()
    
    def test_get_admin_token_failure(self, user_service, mock_requests):
        """Test admin token retrieval failure"""
        # Arrange
        mock_requests.post.side_effect = Exception("Connection error")
        
        # Act & Assert
        with pytest.raises(Exception):
            user_service._get_admin_token()
    
    def test_get_role_id_success(self, user_service, mock_requests):
        """Test successful role ID retrieval"""
        # Arrange
        admin_token = "admin_token_123"
        role_name = "USER"
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "id": "role-123",
            "name": "USER"
        }
        mock_requests.get.return_value = mock_response
        
        # Act
        role_data = user_service._get_role_id(admin_token, role_name)
        
        # Assert
        assert role_data is not None
        assert role_data["id"] == "role-123"
        assert role_data["name"] == "USER"
    
    def test_get_role_id_not_found(self, user_service, mock_requests):
        """Test role ID retrieval when role doesn't exist"""
        # Arrange
        admin_token = "admin_token_123"
        role_name = "NONEXISTENT"
        mock_response = Mock()
        mock_response.status_code = 404
        mock_requests.get.return_value = mock_response
        
        # Act
        role_data = user_service._get_role_id(admin_token, role_name)
        
        # Assert
        assert role_data is None
    
    def test_assign_role_to_user_success(self, user_service, mock_requests):
        """Test successful role assignment"""
        # Arrange
        admin_token = "admin_token_123"
        user_id = "user-123"
        role_name = "USER"
        
        # Mock get role
        mock_get_response = Mock()
        mock_get_response.status_code = 200
        mock_get_response.json.return_value = {"id": "role-123", "name": "USER"}
        
        # Mock assign role
        mock_post_response = Mock()
        mock_post_response.status_code = 204
        
        mock_requests.get.return_value = mock_get_response
        mock_requests.post.return_value = mock_post_response
        
        # Act
        result = user_service._assign_role_to_user(admin_token, user_id, role_name)
        
        # Assert
        assert result is True
    
    def test_assign_role_to_user_role_not_found(self, user_service, mock_requests):
        """Test role assignment when role doesn't exist"""
        # Arrange
        admin_token = "admin_token_123"
        user_id = "user-123"
        role_name = "NONEXISTENT"
        
        mock_response = Mock()
        mock_response.status_code = 404
        mock_requests.get.return_value = mock_response
        
        # Act
        result = user_service._assign_role_to_user(admin_token, user_id, role_name)
        
        # Assert
        assert result is False
    
    def test_create_user_success(self, user_service, mock_requests):
        """Test successful user creation in Keycloak"""
        # Arrange
        user_data = UserCreate(
            username="testuser",
            email="test@example.com",
            firstName="Test",
            lastName="User",
            password="Password123!",
            role="USER"
        )
        
        # Mock admin token
        mock_token_response = Mock()
        mock_token_response.json.return_value = {"access_token": "admin_token"}
        
        # Mock user creation
        mock_create_response = Mock()
        mock_create_response.status_code = 201
        mock_create_response.headers = {"Location": "http://keycloak/users/user-123"}
        
        # Mock role retrieval
        mock_role_response = Mock()
        mock_role_response.status_code = 200
        mock_role_response.json.return_value = {"id": "role-123", "name": "USER"}
        
        # Mock role assignment
        mock_assign_response = Mock()
        mock_assign_response.status_code = 204
        
        mock_requests.post.side_effect = [
            mock_token_response,  # get admin token
            mock_create_response,  # create user
            mock_assign_response  # assign role
        ]
        mock_requests.get.return_value = mock_role_response
        
        # Act
        result = user_service.create_user_in_keycloak(user_data)
        
        # Assert
        assert result is not None
        assert result.username == "testuser"
        assert result.email == "test@example.com"
        assert result.userID == "user-123"
    
    def test_create_user_failure(self, user_service, mock_requests):
        """Test user creation failure"""
        # Arrange
        user_data = UserCreate(
            username="testuser",
            email="test@example.com",
            firstName="Test",
            lastName="User",
            password="Password123!"
        )
        
        mock_token_response = Mock()
        mock_token_response.json.return_value = {"access_token": "admin_token"}
        
        mock_create_response = Mock()
        mock_create_response.status_code = 409  # Conflict
        
        mock_requests.post.side_effect = [mock_token_response, mock_create_response]
        
        # Act
        result = user_service.create_user_in_keycloak(user_data)
        
        # Assert
        assert result is None
    
    def test_get_user_from_keycloak_success(self, user_service, mock_requests):
        """Test successful user retrieval from Keycloak"""
        # Arrange
        user_id = "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
        
        mock_token_response = Mock()
        mock_token_response.json.return_value = {"access_token": "admin_token"}
        
        mock_get_response = Mock()
        mock_get_response.status_code = 200
        mock_get_response.json.return_value = {
            "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
            "username": "testuser",
            "email": "test@example.com",
            "firstName": "Test",
            "lastName": "User",
            "enabled": True,
            "emailVerified": False
        }
        
        mock_requests.post.return_value = mock_token_response
        mock_requests.get.return_value = mock_get_response
        
        # Act
        result = user_service.get_user_from_keycloak(user_id)
        
        # Assert
        assert result is not None
        assert result.userID == "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
        assert result.username == "testuser"
        assert result.email == "test@example.com"
    
    def test_get_user_from_keycloak_not_found(self, user_service, mock_requests):
        """Test user retrieval when user doesn't exist"""
        # Arrange
        user_id = "non-existent"
        
        mock_token_response = Mock()
        mock_token_response.json.return_value = {"access_token": "admin_token"}
        
        mock_get_response = Mock()
        mock_get_response.status_code = 404
        
        mock_requests.post.return_value = mock_token_response
        mock_requests.get.return_value = mock_get_response
        
        # Act
        result = user_service.get_user_from_keycloak(user_id)
        
        # Assert
        assert result is None
    
    def test_update_user_success(self, user_service, mock_requests):
        """Test successful user update in Keycloak"""
        # Arrange
        update_data = UserUpdate(
            userId="a1b2c3d4-e5f6-7890-abcd-ef1234567890",
            email="newemail@example.com",
            firstName="NewName"
        )
        
        mock_token_response = Mock()
        mock_token_response.json.return_value = {"access_token": "admin_token"}
        
        mock_update_response = Mock()
        mock_update_response.status_code = 204
        
        mock_get_response = Mock()
        mock_get_response.status_code = 200
        mock_get_response.json.return_value = {
            "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
            "username": "testuser",
            "email": "newemail@example.com",
            "firstName": "NewName",
            "lastName": "User",
            "enabled": True,
            "emailVerified": False
        }
        
        mock_requests.post.return_value = mock_token_response
        mock_requests.put.return_value = mock_update_response
        mock_requests.get.return_value = mock_get_response
        
        # Act
        result = user_service.update_user_in_keycloak(update_data)
        
        # Assert
        assert result is not None
        assert result.email == "newemail@example.com"
        assert result.firstName == "NewName"
    
    def test_update_user_failure(self, user_service, mock_requests):
        """Test user update failure"""
        # Arrange
        update_data = UserUpdate(
            userId="user-123",
            email="newemail@example.com"
        )
        
        mock_token_response = Mock()
        mock_token_response.json.return_value = {"access_token": "admin_token"}
        
        mock_update_response = Mock()
        mock_update_response.status_code = 404
        
        mock_requests.post.return_value = mock_token_response
        mock_requests.put.return_value = mock_update_response
        
        # Act
        result = user_service.update_user_in_keycloak(update_data)
        
        # Assert
        assert result is None
