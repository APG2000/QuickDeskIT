import logging
from uuid import UUID

from fastapi import APIRouter, HTTPException, status

from src.models.Ticket import *
from src.services.TicketServices import TicketBaseService, TicketAssignmentService, TicketHistoryService
from src.Enums.TicketChangesEnum import TicketChangesEnum
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.Enums.RoleEnum import RoleEnum
from typing import List
from src.core.security import TokenPayload
from src.core.deps import (
    SessionDep, OrgAdminRequired, StaffRequired, AnyRoleRequired,
    assert_self_or_admin, assert_self_or_staff, assert_assignment_access,
    get_ticket_or_403, is_admin,
)

logger = logging.getLogger(__name__)

router = APIRouter()
ticketService     = TicketBaseService()
assignmentService = TicketAssignmentService()
historyService    = TicketHistoryService()


# ============================================================
# TICKETS — LEITURA
# ============================================================

@router.get("/get/{ticket_id}", response_model=TicketRead)
def get_ticket(ticket_id: int, session: SessionDep, user: TokenPayload = AnyRoleRequired):
    ticket = get_ticket_or_403(ticket_id, session, user)
    return TicketRead.model_validate(ticket)


@router.get("/organization/{org_id}/all", response_model=List[TicketRead], dependencies=[OrgAdminRequired])
def list_tickets(session: SessionDep, org_id: int):
    try:
        return ticketService.get_all_tickets(session=session, org_id=org_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.list_error org_id=%s", org_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving tickets.")


@router.get("/user/{user_id}/all", response_model=List[TicketRead])
def list_tickets_by_user(user_id: UUID, session: SessionDep, user: TokenPayload = AnyRoleRequired):
    if RoleEnum.ORG_WORKER in user.roles and not is_admin(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Workers must use /worker_tickets to list their assigned tickets.",
        )
    assert_self_or_admin(user_id, user)
    try:
        return ticketService.get_all_tickets_by_user(session=session, user_id=user_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.list_by_user_error user_id=%s", user_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving user's tickets.")


@router.get("/{worker_id}/worker_tickets", response_model=List[TicketRead])
def list_tickets_by_worker(worker_id: UUID, session: SessionDep, user: TokenPayload = StaffRequired):
    assert_self_or_admin(worker_id, user)
    try:
        return ticketService.get_all_tickets_by_worker(session=session, worker_id=worker_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.list_by_worker_error worker_id=%s", worker_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving worker's tickets.")

@router.get("/worker/{worker_id}/rating-summary")
def get_worker_rating_summary(
    worker_id: UUID,
    session: SessionDep,
    user: TokenPayload = StaffRequired,
):
    try:
        return ticketService.get_worker_rating_summary(session=session, worker_id=worker_id)
    except Exception:
        logger.exception("ticket.worker_rating_summary_error worker_id=%s", worker_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving worker rating summary.",
        )


@router.get("/organization/{org_id}/rating-overview", response_model=TicketRatingOverviewRead, dependencies=[OrgAdminRequired])
def get_organization_rating_overview(org_id: int, session: SessionDep):
    try:
        return ticketService.get_organization_rating_overview(session=session, org_id=org_id)
    except Exception:
        logger.exception("ticket.organization_rating_overview_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving organization rating overview.",
        )


@router.get("/{org_id}/status/{status}", response_model=List[TicketRead], dependencies=[OrgAdminRequired])
def list_tickets_by_status(org_id: int, status: TicketStatusEnum, session: SessionDep):
    try:
        return ticketService.get_all_tickets_by_status(session=session, status=status, org_id=org_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.list_by_status_error org_id=%s status=%s", org_id, status)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving tickets by status.")



@router.get("/assignee/{assignee_id}", response_model=List[TicketRead])
def get_tickets_by_assignee_id(assignee_id: UUID, session: SessionDep, user: TokenPayload = StaffRequired):
    assert_self_or_admin(assignee_id, user)
    try:
        return ticketService.get_tickets_by_asignee_id(session=session, assignee_id=assignee_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.list_by_assignee_error assignee_id=%s", assignee_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving tickets for assignee.")


# ============================================================
# TICKETS — CRIAÇÃO
# ============================================================

@router.post("/create", response_model=TicketRead, status_code=status.HTTP_201_CREATED)
async def create_ticket(session: SessionDep, data: TicketCreate, user: TokenPayload = AnyRoleRequired):
    try:
        ticket = await ticketService.create_ticket(session=session, data=data)
        if not ticket:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to create ticket.")
        logger.info(
            "ticket.created ticket_id=%s org_id=%s category_id=%s created_by=%s",
            ticket.id, data.organizationID, data.categoryID, data.userID,
            extra={"event": "ticket.created", "ticket_id": ticket.id, "org_id": data.organizationID},
        )
        return ticket
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.create_error")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error creating ticket.")


# ============================================================
# TICKETS — MUTAÇÕES (ADMIN)
# ============================================================

@router.put("/{ticket_id}/priority", response_model=TicketRead, dependencies=[StaffRequired])
async def update_priority(session: SessionDep, ticket_id: int, data: TicketPriorityUpdate):
    try:
        ticket = await ticketService.update_ticket_priority(
            session=session, ticket_id=ticket_id,
            new_priority=data.new_priority, changed_by=data.changed_by
        )
        if not ticket:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Failed to update ticket priority.")
        logger.info(
            "ticket.priority_updated ticket_id=%s priority=%s",
            ticket_id, data.new_priority,
            extra={"event": "ticket.priority_updated", "ticket_id": ticket_id},
        )
        return ticket
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.update_priority_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while updating ticket priority.")


@router.put("/{ticket_id}/category", response_model=TicketRead, dependencies=[OrgAdminRequired])
def update_category(session: SessionDep, ticket_id: int, data: TicketCategoryUpdate):
    try:
        ticket = ticketService.update_ticket_category(
            session=session, ticket_id=ticket_id,
            new_category=data.category_id, changed_by=data.changed_by
        )
        if not ticket:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Failed to update category.")
        logger.info(
            "ticket.category_updated ticket_id=%s category_id=%s",
            ticket_id, data.category_id,
            extra={"event": "ticket.category_updated", "ticket_id": ticket_id, "category_id": data.category_id},
        )
        return ticket
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.update_category_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while updating ticket category.")


@router.put("/{ticket_id}/service", response_model=TicketRead, dependencies=[OrgAdminRequired])
def update_service(session: SessionDep, ticket_id: int, data: TicketServiceUpdate):
    try:
        ticket = ticketService.update_ticket_service(
            session=session, ticket_id=ticket_id,
            new_service_id=data.service_id, changed_by=data.changed_by
        )
        if not ticket:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Failed to update service.")
        logger.info(
            "ticket.service_updated ticket_id=%s service_id=%s",
            ticket_id, data.service_id,
            extra={"event": "ticket.service_updated", "ticket_id": ticket_id, "service_id": data.service_id},
        )
        return ticket
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.update_service_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while updating ticket service.")


# ============================================================
# TICKETS — MUTAÇÕES (PARTICIPANTE DO TICKET)
# ============================================================

@router.put("/{ticket_id}/status", response_model=TicketRead)
async def update_status(session: SessionDep, ticket_id: int, data: TicketStatusUpdate, user: TokenPayload = StaffRequired):
    ticket = get_ticket_or_403(ticket_id, session, user)
    try:
        result = await ticketService.update_ticket_status(
            session=session, ticket_id=ticket_id,
            new_status=data.ticketStatus, changed_by=user.sub,
        )
        logger.info("ticket.status_changed ticket_id=%s status=%s", ticket_id, data.ticketStatus,
                    extra={"event": "ticket.status_changed", "ticket_id": ticket_id})
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.update_status_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error updating status.")


@router.put("/{ticket_id}/description", response_model=TicketRead)
def update_description(session: SessionDep, ticket_id: int, data: TicketDescriptionUpdate, user: TokenPayload = StaffRequired):
    get_ticket_or_403(ticket_id, session, user)
    try:
        result = ticketService.update_ticket_description(
            session=session, ticket_id=ticket_id,
            new_description=data.description, changed_by=user.sub,
        )
        logger.info("ticket.description_updated ticket_id=%s", ticket_id,
                    extra={"event": "ticket.description_updated", "ticket_id": ticket_id})
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.update_description_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error updating description.")


@router.put("/{ticket_id}/reopen", response_model=TicketRead)
async def reopen_ticket(session: SessionDep, ticket_id: int, changed_by: UUID, user: TokenPayload = StaffRequired):
    get_ticket_or_403(ticket_id, session, user)
    try:
        result = await ticketService.reopen_ticket(session=session, ticket_id=ticket_id, changed_by=changed_by)
        logger.info("ticket.reopened ticket_id=%s", ticket_id,
                    extra={"event": "ticket.reopened", "ticket_id": ticket_id})
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.reopen_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error reopening ticket.")


@router.put("/{ticket_id}/close", response_model=TicketRead)
async def close_ticket(session: SessionDep, ticket_id: int, changed_by: UUID, user: TokenPayload = StaffRequired):
    get_ticket_or_403(ticket_id, session, user)
    try:
        result = await ticketService.close_ticket(session=session, ticket_id=ticket_id, changed_by=changed_by)
        logger.info("ticket.closed ticket_id=%s", ticket_id,
                    extra={"event": "ticket.closed", "ticket_id": ticket_id})
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.close_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error closing ticket.")


@router.post("/{ticket_id}/rating", response_model=TicketRatingRead, status_code=status.HTTP_201_CREATED)
def rate_ticket(ticket_id: int, data: TicketRatingCreate, session: SessionDep, user: TokenPayload = AnyRoleRequired):
    ticket = get_ticket_or_403(ticket_id, session, user)
    if str(ticket.userID) != str(user.sub):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the ticket requester can submit a rating.")
    if ticket.ticketStatus != TicketStatusEnum.CLOSED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ticket must be closed before it can be rated.")
    existing_rating = ticketService.get_ticket_rating(session=session, ticket_id=ticket_id)
    if existing_rating:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ticket already has a rating.")
    try:
        rating = ticketService.create_ticket_rating(session=session, ticket_id=ticket_id, data=data, user_id=UUID(user.sub))
        if not rating:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to create ticket rating.")
        logger.info("ticket.rated ticket_id=%s rating=%s", ticket_id, data.rating,
                    extra={"event": "ticket.rated", "ticket_id": ticket_id})
        return rating
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.rate_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while rating ticket.")


@router.get("/{ticket_id}/rating", response_model=TicketRatingRead)
def get_ticket_rating(session: SessionDep, ticket_id: int, user: TokenPayload = AnyRoleRequired):
    get_ticket_or_403(ticket_id, session, user)
    try:
        rating = ticketService.get_ticket_rating(session=session, ticket_id=ticket_id)
        if not rating:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket rating not found.")
        return rating
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.get_rating_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving ticket rating.")


@router.put("/{ticket_id}/resolve", response_model=TicketRead)
def resolve_ticket(session: SessionDep, ticket_id: int, changed_by: UUID, user: TokenPayload = StaffRequired):
    get_ticket_or_403(ticket_id, session, user)
    try:
        result = ticketService.resolve_ticket(session=session, ticket_id=ticket_id, changed_by=changed_by)
        logger.info("ticket.resolved ticket_id=%s", ticket_id,
                    extra={"event": "ticket.resolved", "ticket_id": ticket_id})
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.resolve_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error resolving ticket.")


# ============================================================
# ASSIGNMENTS
# ============================================================

@router.put("/assign", response_model=TicketAssignmentRead, dependencies=[OrgAdminRequired])
async def assign_ticket(session: SessionDep, data: TicketAssignmentCreate):
    try:
        result = await assignmentService.assign_ticket(session=session, data=data)
        logger.info("ticket.assigned ticket_id=%s assigned_to=%s", data.ticketId, data.assignedTo,
                    extra={"event": "ticket.assigned", "ticket_id": data.ticketId, "worker_id": str(data.assignedTo)})
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.assign_error ticket_id=%s", data.ticketId)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error assigning ticket.")


@router.get("/assignments/{assignment_id}", response_model=TicketAssignmentRead)
def get_assignment_by_id(session: SessionDep, assignment_id: int, user: TokenPayload = StaffRequired):
    try:
        result = assignmentService.get_assignment_by_id(session=session, assignment_id=assignment_id)
        if not result:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found.")
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.get_assignment_error assignment_id=%s", assignment_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error fetching assignment.")

@router.get("/{ticket_id}/assignments", response_model=List[TicketAssignmentRead])
def get_assignments_by_ticket_id(session: SessionDep, ticket_id: int, user: TokenPayload = StaffRequired):
    try:
        return assignmentService.get_all_assignments_by_ticket_id(session=session, ticket_id=ticket_id)
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.get_assignments_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error fetching assignments.")


@router.get("/assignments/assignee/{assignee_id}", response_model=List[TicketAssignmentRead])
def get_assignments_by_assignee_id(session: SessionDep, assignee_id: UUID, user: TokenPayload = StaffRequired):
    assert_self_or_admin(assignee_id, user)
    try:
        return assignmentService.get_all_assignments_by_assignee_id(session=session, assignee_id=assignee_id)
    except HTTPException:
        raise
    except Exception:
        logger.exception("ticket.get_assignments_by_assignee_error assignee_id=%s", assignee_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error fetching assignments by assignee.")


@router.get("/{ticket_id}/assignee", response_model=UUID)
def get_ticket_assignee(session: SessionDep, ticket_id: int, user: TokenPayload = StaffRequired):

    get_ticket_or_403(ticket_id, session, user)
    try:
        assignee = ticketService.get_assignee_by_ticket_id(session=session, ticket_id=ticket_id)
        if not assignee:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignee not found or ticket does not exist.")
        return assignee
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.get_assignee_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving assignee.")


# ============================================================
# VERIFY ACCESS (interno/admin)
# ============================================================

@router.get("/verify_access/{ticket_id}/user/{worker_id}", response_model=bool, dependencies=[StaffRequired])
def verify_ticket_access(ticket_id: int, worker_id: UUID, session: SessionDep):
    try:
        return ticketService.verify_ticket_access(session=session, ticket_id=ticket_id, worker_id=worker_id)
    except Exception as e:
        logger.exception("ticket.verify_access_error ticket_id=%s, worker_id=%s", ticket_id, worker_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while verifying ticket access.")


# ============================================================
# HISTÓRICO
# ============================================================

@router.post("/history/log", response_model=TicketHistoryRead, status_code=status.HTTP_201_CREATED)
def log_ticket_change(session: SessionDep, history_data: TicketHistoryCreate, user: TokenPayload = AnyRoleRequired):
    get_ticket_or_403(history_data.ticketId, session, user)
    try:
        history_entry = historyService.log_ticket_change(session=session, data=history_data)
        logger.info(
            "ticket.history_logged ticket_id=%s change_type=%s changed_by=%s",
            history_data.ticketId, history_data.changeType, history_data.changedBy,
            extra={"event": "ticket.history_logged", "ticket_id": history_data.ticketId, "change_type": history_data.changeType},
        )
        if not history_entry:
            logger.exception("ticket.log_history_failed ticket_id=%s", history_data.ticketId)
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to log ticket history change.")
        return history_entry
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.log_history_error ticket_id=%s", history_data.ticketId)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while logging ticket history.")


@router.get("/{ticket_id}/history", response_model=List[TicketHistoryRead])
def get_ticket_history(session: SessionDep, ticket_id: int, user: TokenPayload = AnyRoleRequired):
    get_ticket_or_403(ticket_id, session, user)
    try:
        history = historyService.get_ticket_history_by_ticket_id(session=session, ticket_id=ticket_id)
        if not history:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"No history found for ticket with id {ticket_id}.")
        return history
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.get_history_error ticket_id=%s", ticket_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving ticket history.")


@router.get("/{ticket_id}/history/{change_type}", response_model=List[TicketHistoryRead])
def get_ticket_history_by_change_type(
    session: SessionDep, ticket_id: int, change_type: str, user: TokenPayload = AnyRoleRequired
):
    get_ticket_or_403(ticket_id, session, user)
    try:
        try:
            change_type_enum = TicketChangesEnum(change_type)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid change type: {change_type}")

        result = historyService.get_history_by_change_type(
            session=session, ticket_id=ticket_id, change_type=change_type_enum
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No history entries found for ticket {ticket_id} with change type '{change_type}'.",
            )
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("ticket.get_filtered_history_error ticket_id=%s, change_type=%s", ticket_id, change_type)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error while retrieving filtered ticket history.")