"""
Tests for Ticket routes
"""
import pytest
from uuid import uuid4
from datetime import datetime, timezone
from fastapi import status
from src.models.Ticket import TicketRead, TicketAssignmentRead, TicketHistoryRead
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.Enums.TicketChangesEnum import TicketChangesEnum


class TestCreateTicket:
    def test_create_ticket_success(self, client, mock_ticket_base_service):
        """Test successful ticket creation"""
        user_id = uuid4()
        assigned_to = uuid4()
        
        payload = {
            "organizationID": 1,
            "serviceID": 1,
            "formID": "form123",
            "formSubmissionID": "sub456",
            "userID": str(user_id),
            "assignedTo": str(assigned_to),
            "categoryID": 1,
            "description": "Test ticket"
        }
        
        expected = TicketRead(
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
            description="Test ticket",
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.create_ticket.return_value = expected
        
        response = client.post("/api/tickets/create", json=payload)
        
        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["id"] == 1

    def test_create_ticket_failure(self, client, mock_ticket_base_service):
        """Test ticket creation failure"""
        payload = {
            "organizationID": 1,
            "serviceID": 1,
            "formID": "form123",
            "formSubmissionID": "sub456",
            "userID": str(uuid4()),
            "assignedTo": str(uuid4()),
            "categoryID": 1
        }
        
        # Mock deve lançar exceção para simular falha
        mock_ticket_base_service.create_ticket.side_effect = Exception("Database error")
        
        response = client.post("/api/tickets/create", json=payload)
        
        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR


class TestGetTicket:
    def test_get_ticket_success(self, client, mock_ticket_base_service):
        """Test successfully retrieving a ticket"""
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=1,
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.get_ticket_by_id.return_value = expected
        
        response = client.get("/api/tickets/get/1")
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == 1

    def test_get_ticket_not_found(self, client, mock_ticket_base_service):
        """Test retrieving non-existing ticket"""
        # Mock retorna None, e o router lança 404
        mock_ticket_base_service.get_ticket_by_id.return_value = None
        
        response = client.get("/api/tickets/get/999")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND


class TestListTickets:
    def test_list_all_tickets(self, client, mock_ticket_base_service):
        """Test retrieving all tickets"""
        tickets = [
            TicketRead(
                id=i,
                organizationID=1,
                serviceID=1,
                formID=f"form{i}",
                formSubmissionID=f"sub{i}",
                userID=uuid4(),
                assignedTo=uuid4(),
                ticketStatus=TicketStatusEnum.OPEN,
                ticketPriority=TicketPriorityEnum.LOW,
                categoryID=1,
                createdAt=datetime.now(timezone.utc)
            )
            for i in range(1, 3)
        ]
        
        mock_ticket_base_service.get_all_tickets.return_value = tickets
        
        response = client.get("/api/tickets/all")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 2


class TestListTicketsByUser:
    def test_list_tickets_by_user(self, client, mock_ticket_base_service):
        """Test retrieving tickets by user ID"""
        user_id = uuid4()
        
        tickets = [
            TicketRead(
                id=1,
                organizationID=1,
                serviceID=1,
                formID="form1",
                formSubmissionID="sub1",
                userID=user_id,
                assignedTo=uuid4(),
                ticketStatus=TicketStatusEnum.OPEN,
                ticketPriority=TicketPriorityEnum.LOW,
                categoryID=1,
                createdAt=datetime.now(timezone.utc)
            )
        ]
        
        mock_ticket_base_service.get_all_tickets_by_user.return_value = tickets
        
        response = client.get(f"/api/tickets/user/{user_id}/all")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 1

class TestOrganizationRatingOverview:
    def test_get_organization_rating_overview_success(self, client, mock_ticket_base_service):
        expected = {
            "organization_id": 1,
            "average_rating": 4.5,
            "total_ratings": 2,
            "ratings_by_star": [
                {"stars": 1, "count": 0},
                {"stars": 2, "count": 0},
                {"stars": 3, "count": 0},
                {"stars": 4, "count": 1},
                {"stars": 5, "count": 1},
            ],
            "this_month_average": 4.5,
            "this_month_total": 2,
            "last_week_average": 4.5,
            "last_week_total": 2,
            "ratings": [
                {"ticketId": 1, "rating": 5, "description": "Great", "createdAt": "2026-01-01T00:00:00Z"},
                {"ticketId": 2, "rating": 4, "description": "Good", "createdAt": "2026-01-02T00:00:00Z"},
            ],
        }
        mock_ticket_base_service.get_organization_rating_overview.return_value = expected

        response = client.get("/api/tickets/organization/1/rating-overview")

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["organization_id"] == 1

    def test_get_organization_rating_overview_failure(self, client, mock_ticket_base_service):
        mock_ticket_base_service.get_organization_rating_overview.side_effect = Exception("DB error")
        response = client.get("/api/tickets/organization/1/rating-overview")
        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR

class TestUpdateTicketStatus:
    def test_update_status_success(self, client, mock_ticket_base_service):
        """Test successfully updating ticket status"""
        changed_by = uuid4()
        
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.IN_PROGRESS,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=1,
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.update_ticket_status.return_value = expected
        
        response = client.put("/api/tickets/1/status", json={
            "new_status": "IN_PROGRESS",
            "changed_by": str(changed_by)
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["ticketStatus"] == "IN_PROGRESS"

    def test_update_status_failure(self, client, mock_ticket_base_service):
        """Test ticket status update failure"""
        # Mock deve lançar exceção para simular falha
        mock_ticket_base_service.update_ticket_status.side_effect = Exception("Database error")
        
        response = client.put("/api/tickets/1/status", json={
            "new_status": "IN_PROGRESS",
            "changed_by": str(uuid4())
        })
        
        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR


class TestUpdateTicketPriority:
    def test_update_priority_success(self, client, mock_ticket_base_service):
        """Test successfully updating ticket priority"""
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.HIGH,
            categoryID=1,
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.update_ticket_priority.return_value = expected
        
        response = client.put("/api/tickets/1/priority", json={
            "new_priority": "HIGH",
            "changed_by": str(uuid4())
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["ticketPriority"] == "HIGH"


class TestUpdateTicketDescription:
    def test_update_description_success(self, client, mock_ticket_base_service):
        """Test successfully updating ticket description"""
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=1,
            description="Updated description",
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.update_ticket_description.return_value = expected
        
        response = client.put("/api/tickets/1/description", json={
            "description": "Updated description",
            "changed_by": str(uuid4())
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["description"] == "Updated description"


class TestGetTicketAssignee:
    def test_get_assignee_success(self, client, mock_ticket_base_service):
        """Test successfully getting ticket assignee"""
        assignee_id = uuid4()
        
        mock_ticket_base_service.get_assignee_by_ticket_id.return_value = assignee_id
        
        response = client.get("/api/tickets/1/assignee")
        
        assert response.status_code == status.HTTP_200_OK

    def test_get_assignee_not_found(self, client, mock_ticket_base_service):
        """Test getting assignee for non-existing ticket"""
        # Mock retorna None, e o router lança 404
        mock_ticket_base_service.get_assignee_by_ticket_id.return_value = None
        
        response = client.get("/api/tickets/999/assignee")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND


class TestUpdateTicketCategory:
    def test_update_category_success(self, client, mock_ticket_base_service):
        """Test successfully updating ticket category"""
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=2,
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.update_ticket_category.return_value = expected
        
        response = client.put("/api/tickets/1/category", json={
            "category_id": 2,
            "changed_by": str(uuid4())
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["categoryID"] == 2


class TestUpdateTicketService:
    def test_update_service_success(self, client, mock_ticket_base_service):
        """Test successfully updating ticket service"""
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=2,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=1,
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.update_ticket_service.return_value = expected
        
        response = client.put("/api/tickets/1/service", json={
            "service_id": 2,
            "changed_by": str(uuid4())
        })
        
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["serviceID"] == 2


class TestReopenTicket:
    def test_reopen_ticket_success(self, client, mock_ticket_base_service):
        """Test successfully reopening a ticket"""
        changed_by = uuid4()
        
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.OPEN,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=1,
            createdAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.reopen_ticket.return_value = expected
        
        response = client.put(f"/api/tickets/1/reopen?changed_by={changed_by}")
        
        assert response.status_code == status.HTTP_200_OK


class TestCloseTicket:
    def test_close_ticket_success(self, client, mock_ticket_base_service):
        """Test successfully closing a ticket"""
        changed_by = uuid4()
        
        expected = TicketRead(
            id=1,
            organizationID=1,
            serviceID=1,
            formID="form123",
            formSubmissionID="sub456",
            userID=uuid4(),
            assignedTo=uuid4(),
            ticketStatus=TicketStatusEnum.CLOSED,
            ticketPriority=TicketPriorityEnum.LOW,
            categoryID=1,
            createdAt=datetime.now(timezone.utc),
            closedAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_base_service.close_ticket.return_value = expected
        
        response = client.put(f"/api/tickets/1/close?changed_by={changed_by}")
        
        assert response.status_code == status.HTTP_200_OK


class TestAssignTicket:
    def test_assign_ticket_success(self, client, mock_ticket_assignment_service):
        """Test successfully assigning a ticket"""
        assigned_to = uuid4()
        
        expected = TicketAssignmentRead(
            id=1,
            ticketId=1,
            assignedTo=assigned_to,
            assignedAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_assignment_service.assign_ticket.return_value = expected
        
        response = client.post("/api/tickets/assign", json={
            "ticketId": 1,
            "assignedTo": str(assigned_to)
        })
        
        assert response.status_code == status.HTTP_201_CREATED


class TestGetAssignment:
    def test_get_assignment_success(self, client, mock_ticket_assignment_service):
        """Test successfully getting an assignment"""
        expected = TicketAssignmentRead(
            id=1,
            ticketId=1,
            assignedTo=uuid4(),
            assignedAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_assignment_service.get_assignment_by_id.return_value = expected
        
        response = client.get("/api/tickets/assignments/1")
        
        assert response.status_code == status.HTTP_200_OK

    def test_get_assignment_not_found(self, client, mock_ticket_assignment_service):
        """Test getting non-existing assignment"""
        # Mock retorna None, e o router lança 404
        mock_ticket_assignment_service.get_assignment_by_id.return_value = None
        
        response = client.get("/api/tickets/assignments/999")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND


class TestGetAssignmentsByTicket:
    def test_get_assignments_by_ticket(self, client, mock_ticket_assignment_service):
        """Test getting assignments by ticket ID"""
        assignments = [
            TicketAssignmentRead(
                id=1,
                ticketId=1,
                assignedTo=uuid4(),
                assignedAt=datetime.now(timezone.utc)
            )
        ]
        
        mock_ticket_assignment_service.get_all_assignments_by_ticket_id.return_value = assignments
        
        response = client.get("/api/tickets/1/assignments")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 1


class TestGetAssignmentsByAssignee:
    def test_get_assignments_by_assignee(self, client, mock_ticket_assignment_service):
        """Test getting assignments by assignee ID"""
        assignee_id = uuid4()
        
        assignments = [
            TicketAssignmentRead(
                id=1,
                ticketId=1,
                assignedTo=assignee_id,
                assignedAt=datetime.now(timezone.utc)
            )
        ]
        
        mock_ticket_assignment_service.get_all_assignments_by_assignee_id.return_value = assignments
        
        response = client.get(f"/api/tickets/assignments/assignee/{assignee_id}")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 1


class TestLogTicketChange:
    def test_log_change_success(self, client, mock_ticket_history_service):
        """Test successfully logging a ticket change"""
        changed_by = uuid4()
        
        expected = TicketHistoryRead(
            id=1,
            ticketId=1,
            changedBy=changed_by,
            changeType=TicketChangesEnum.STATUS_CHANGED,
            oldValue="OPEN",
            newValue="IN_PROGRESS",
            changedAt=datetime.now(timezone.utc)
        )
        
        mock_ticket_history_service.log_ticket_change.return_value = expected
        
        response = client.post("/api/tickets/history/log", json={
            "ticketId": 1,
            "changedBy": str(changed_by),
            "changeType": "STATUS_CHANGED",
            "oldValue": "OPEN",
            "newValue": "IN_PROGRESS"
        })
        
        assert response.status_code == status.HTTP_201_CREATED


class TestGetTicketHistory:
    def test_get_history_success(self, client, mock_ticket_history_service):
        """Test successfully getting ticket history"""
        history = [
            TicketHistoryRead(
                id=1,
                ticketId=1,
                changedBy=uuid4(),
                changeType=TicketChangesEnum.STATUS_CHANGED,
                oldValue="OPEN",
                newValue="IN_PROGRESS",
                changedAt=datetime.now(timezone.utc)
            )
        ]
        
        mock_ticket_history_service.get_ticket_history_by_ticket_id.return_value = history
        
        response = client.get("/api/tickets/1/history")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 1

    def test_get_history_not_found(self, client, mock_ticket_history_service):
        """Test getting history for non-existing ticket"""
        # Mock retorna None, e o router lança 404
        mock_ticket_history_service.get_ticket_history_by_ticket_id.return_value = None
        
        response = client.get("/api/tickets/999/history")
        
        assert response.status_code == status.HTTP_404_NOT_FOUND


class TestGetHistoryByChangeType:
    def test_get_history_by_change_type(self, client, mock_ticket_history_service):
        """Test getting history filtered by change type"""
        history = [
            TicketHistoryRead(
                id=1,
                ticketId=1,
                changedBy=uuid4(),
                changeType=TicketChangesEnum.STATUS_CHANGED,
                oldValue="OPEN",
                newValue="IN_PROGRESS",
                changedAt=datetime.now(timezone.utc)
            )
        ]
        
        mock_ticket_history_service.get_history_by_change_type.return_value = history
        
        response = client.get("/api/tickets/1/history/STATUS_CHANGED")
        
        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 1

    def test_get_history_invalid_change_type(self, client, mock_ticket_history_service):
        """Test getting history with invalid change type"""
        # Este endpoint valida o enum antes de chamar o serviço
        response = client.get("/api/tickets/1/history/INVALID_TYPE")
        
        # O ValueError ao criar o enum resulta em 400
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "Invalid change type" in response.json()["detail"]
