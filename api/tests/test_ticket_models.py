"""
Tests for Ticket models
"""
import pytest
from datetime import datetime, timezone
from uuid import uuid4
from src.models.Ticket import (
    TicketBase, TicketCreate, TicketRead, TicketUpdate,
    TicketResponse, TicketResponseCreate, TicketResponseRead, TicketResponseUpdate,
    TicketAssignment, TicketAssignmentCreate, TicketAssignmentRead, TicketAssignmentUpdate,
    TicketHistory, TicketHistoryCreate, TicketHistoryRead,
    TicketStatusUpdate, TicketPriorityUpdate, TicketDescriptionUpdate,
    TicketCategoryUpdate, TicketServiceUpdate
)
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.Enums.TicketVisibilityEnum import TicketVisibilityEnum
from src.Enums.TicketChangesEnum import TicketChangesEnum


class TestTicketCreate:
    def test_ticket_create_minimal(self):
        """Test TicketCreate with minimal required fields"""
        user_id = uuid4()
        assigned_to = uuid4()
        
        ticket = TicketCreate(
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=user_id,
            assignedTo=assigned_to,
            categoryID=1
        )
        
        assert ticket.organizationID == 1
        assert ticket.serviceID == 1
        assert ticket.userID == user_id
        assert ticket.ticketStatus == TicketStatusEnum.OPEN
        assert ticket.ticketPriority == TicketPriorityEnum.LOW

    def test_ticket_create_with_all_fields(self):
        """Test TicketCreate with all fields"""
        user_id = uuid4()
        assigned_to = uuid4()
        
        ticket = TicketCreate(
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=user_id,
            assignedTo=assigned_to,
            ticketStatus=TicketStatusEnum.IN_PROGRESS,
            ticketPriority=TicketPriorityEnum.HIGH,
            categoryID=1,
            description="Test ticket"
        )
        
        assert ticket.ticketStatus == TicketStatusEnum.IN_PROGRESS
        assert ticket.ticketPriority == TicketPriorityEnum.HIGH
        assert ticket.description == "Test ticket"


class TestTicketRead:
    def test_ticket_read(self):
        """Test TicketRead model"""
        user_id = uuid4()
        assigned_to = uuid4()
        now = datetime.now(timezone.utc)
        
        ticket = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=user_id,
            assignedTo=assigned_to,
            ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=1,
            createdAt=now
        )
        
        assert ticket.id == 1
        assert ticket.createdAt == now


class TestTicketUpdate:
    def test_ticket_update_partial(self):
        """Test TicketUpdate with partial fields"""
        update = TicketUpdate(
            ticketStatus=TicketStatusEnum.RESOLVED
        )
        
        assert update.ticketStatus == TicketStatusEnum.RESOLVED
        assert update.assignedTo is None


class TestTicketResponseCreate:
    def test_ticket_response_create(self):
        """Test TicketResponseCreate"""
        user_id = uuid4()
        
        response = TicketResponseCreate(
            ticketId=1,
            userID=user_id,
            content={"message": "Test response"},
            sentAt="2024-01-01T00:00:00Z"
        )
        
        assert response.ticketId == 1
        assert response.visibility == TicketVisibilityEnum.PUBLIC


class TestTicketResponseRead:
    def test_ticket_response_read(self):
        """Test TicketResponseRead"""
        user_id = uuid4()
        
        response = TicketResponseRead(
            id=1,
            ticketId=1,
            userID=user_id,
            visibility=TicketVisibilityEnum.PRIVATE
        )
        
        assert response.id == 1
        assert response.visibility == TicketVisibilityEnum.PRIVATE


class TestTicketAssignmentCreate:
    def test_ticket_assignment_create(self):
        """Test TicketAssignmentCreate"""
        assigned_to = uuid4()
        
        assignment = TicketAssignmentCreate(
            ticketId=1,
            assignedTo=assigned_to
        )
        
        assert assignment.ticketId == 1
        assert assignment.assignedTo == assigned_to


class TestTicketHistoryCreate:
    def test_ticket_history_create(self):
        """Test TicketHistoryCreate"""
        changed_by = uuid4()
        
        history = TicketHistoryCreate(
            ticketId=1,
            changedBy=changed_by,
            changeType=TicketChangesEnum.STATUS_CHANGED,
            oldValue="OPEN",
            newValue="IN_PROGRESS"
        )
        
        assert history.ticketId == 1
        assert history.changeType == TicketChangesEnum.STATUS_CHANGED


class TestTicketStatusUpdate:
    def test_ticket_status_update(self):
        """Test TicketStatusUpdate"""
        changed_by = uuid4()
        
        update = TicketStatusUpdate(
            new_status=TicketStatusEnum.CLOSED,
            changed_by=changed_by
        )
        
        assert update.new_status == TicketStatusEnum.CLOSED


class TestTicketPriorityUpdate:
    def test_ticket_priority_update(self):
        """Test TicketPriorityUpdate"""
        changed_by = uuid4()
        
        update = TicketPriorityUpdate(
            new_priority=TicketPriorityEnum.CRITICAL,
            changed_by=changed_by
        )
        
        assert update.new_priority == TicketPriorityEnum.CRITICAL
