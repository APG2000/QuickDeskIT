from enum import Enum

class RoleEnum(str, Enum):
    ORG_ADMIN = "ORG_ADMIN"
    USER = "USER"
    QUICK_DESK_ADMIN = "QUICK_DESK_ADMIN"
    ORG_WORKER = "ORG_WORKER"