from uuid import UUID
from fastapi import HTTPException, status
from sqlmodel import Session

from src.core.security import TokenPayload
from src.Enums.RoleEnum import RoleEnum
from src.models.Ticket import TicketBase

ADMIN_ROLES = {RoleEnum.ORG_ADMIN}
STAFF_ROLES = {RoleEnum.ORG_ADMIN, RoleEnum.ORG_WORKER}


def is_admin(user: TokenPayload) -> bool:
    return bool(ADMIN_ROLES & set(user.roles))


def is_staff(user: TokenPayload) -> bool:
    return bool(STAFF_ROLES & set(user.roles))


def is_worker(user: TokenPayload) -> bool:
    return RoleEnum.ORG_WORKER in user.roles



def get_ticket_model(ticket_id: int, session: Session):
    
    ticket = session.get(TicketBase, ticket_id)
    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Ticket {ticket_id} not found.",
        )
    return ticket


def assert_ticket_participant(ticket, user: TokenPayload) -> None:
    if is_admin(user):
        return

    is_owner    = str(ticket.userID) == str(user.sub)
    is_assigned = ticket.assignedTo and str(ticket.assignedTo) == str(user.sub)

    if not (is_owner or is_assigned):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: you are not a participant of this ticket.",
        )


def get_ticket_or_403(ticket_id: int, session: Session, user: TokenPayload):
    ticket = get_ticket_model(ticket_id, session)
    assert_ticket_participant(ticket, user)
    return ticket



def assert_self_or_admin(target_id: str | UUID, user: TokenPayload) -> None:
    if is_admin(user):
        return
    if str(target_id) != str(user.sub):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: you can only access your own data.",
        )

def assert_self_or_staff(target_id: str | UUID, user: TokenPayload) -> None:
    if is_staff(user):
        return
    if str(target_id) != str(user.sub):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: you can only access your own data.",
        )

def assert_sender_is_self(sender_id: str, user: TokenPayload) -> None:
    if str(sender_id) != str(user.sub):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: senderID does not match authenticated user.",
        )

def assert_assignment_access(assignment, user: TokenPayload) -> None:
    if is_admin(user):
        return
    if str(assignment.assignedTo) != str(user.sub):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: you can only access your own assignments.",
        )