"""
Unit tests for User models
"""
import pytest
from pydantic import ValidationError
from uuid import uuid4
from src.models.user import UserCreate, UserResponse, UserUpdate, UserInfoCreate


class TestUserInfoCreate:
    """Tests for UserInfoCreate model"""

    def test_user_info_create_valid(self):
        """Valid creation"""
        user_id = uuid4()

        user = UserInfoCreate(
            id=user_id,
            organization_id=25
        )

        assert user.id == user_id
        assert user.organization_id == 25
    
    def test_user_info_create_missing_fields(self):
        """Fields are required"""

        with pytest.raises(ValidationError):
            UserInfoCreate(
                organization_id=10
                # missing id
            )

class TestUserCreate:
    """Tests for UserCreate model"""
    
    def test_user_create_valid(self):
        """Test creating a valid UserCreate instance"""
        # Arrange & Act
        user = UserCreate(
            username="testuser",
            email="test@example.com",
            firstName="Test",
            lastName="User",
            password="Password123!",
            role="USER"
        )
        
        # Assert
        assert user.username == "testuser"
        assert user.email == "test@example.com"
        assert user.firstName == "Test"
        assert user.lastName == "User"
        assert user.password == "Password123!"
        assert user.role == "USER"
        assert user.enabled is True
        assert user.emailVerified is False
    
    def test_user_create_default_values(self):
        """Test default values in UserCreate"""
        # Arrange & Act
        user = UserCreate(
            username="testuser",
            email="test@example.com",
            firstName="Test",
            lastName="User",
            password="Password123!"
        )
        
        # Assert
        assert user.enabled is True
        assert user.emailVerified is False
        assert user.role == "USER"
    
    def test_user_create_missing_required_fields(self):
        """Test UserCreate with missing required fields"""
        # Act & Assert
        with pytest.raises(ValidationError):
            UserCreate(
                username="testuser",
                email="test@example.com"
                # Missing firstName, lastName, password
            )


class TestUserResponse:
    """Tests for UserResponse model"""
    
    def test_user_response_valid(self):
        """Test creating a valid UserResponse instance"""
        # Arrange & Act
        user = UserResponse(
            userID="user-123",
            username="testuser",
            email="test@example.com",
            firstName="Test",
            lastName="User",
            enabled=True,
            emailVerified=False
        )
        
        # Assert
        assert user.userID == "user-123"
        assert user.username == "testuser"
        assert user.email == "test@example.com"
        assert user.firstName == "Test"
        assert user.lastName == "User"
        assert user.enabled is True
        assert user.emailVerified is False
    
    def test_user_response_with_attributes(self):
        """Test UserResponse with optional attributes"""
        # Arrange & Act
        user = UserResponse(
            userID="user-123",
            username="testuser",
            email="test@example.com",
            firstName="Test",
            lastName="User",
            enabled=True,
            emailVerified=False,
            attributes={"customField": "value"}
        )
        
        # Assert
        assert user.attributes == {"customField": "value"}


class TestUserUpdate:
    """Tests for UserUpdate model"""
    
    def test_user_update_all_fields(self):
        """Test UserUpdate with all fields"""
        # Arrange & Act
        update = UserUpdate(
            userId="user-123",
            email="newemail@example.com",
            firstName="NewName",
            lastName="NewLastName",
            enabled=False,
            emailVerified=True
        )
        
        # Assert
        assert update.userId == "user-123"
        assert update.email == "newemail@example.com"
        assert update.firstName == "NewName"
        assert update.lastName == "NewLastName"
        assert update.enabled is False
        assert update.emailVerified is True
    
    def test_user_update_partial_fields(self):
        """Test UserUpdate with only some fields"""
        # Arrange & Act
        update = UserUpdate(
            userId="user-123",
            email="newemail@example.com"
        )
        
        # Assert
        assert update.userId == "user-123"
        assert update.email == "newemail@example.com"
        assert update.firstName is None
        assert update.lastName is None
        assert update.enabled is None
        assert update.emailVerified is None
    
    def test_user_update_missing_user_id(self):
        """Test UserUpdate without userId"""
        # Act & Assert
        with pytest.raises(ValidationError):
            UserUpdate(
                email="newemail@example.com"
                # Missing userId
            )
