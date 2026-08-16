from enum import Enum


class TicketStatusEnum(str, Enum):
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    SOLVED = "SOLVED"
    CLOSED = "CLOSED"
    REOPENED = "REOPENED"