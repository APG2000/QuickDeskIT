from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import UniqueConstraint
from sqlmodel import Column, Field, SQLModel, String

from src.Enums.TicketPriorityEnum import TicketPriorityEnum


# ---------------------------------------------------------------------------
# DATABASE MODEL
# ---------------------------------------------------------------------------

class SLARule(SQLModel, table=True):
    """
    Regra de SLA configurável por organização, com granularidade opcional
    até serviço ou categoria.

    Hierarquia de resolução (da mais específica para a mais genérica):
      1. organizationID + serviceID + categoryID + priority  → nível categoria
      2. organizationID + serviceID + NULL        + priority  → nível serviço
      3. organizationID + NULL       + NULL        + priority  → nível organização (fallback)

    Constraint: UNIQUE(organizationID, serviceID, categoryID, priority)
    Invariante: categoryID preenchido implica serviceID preenchido.
    """

    __tablename__ = "slarule"

    id: Optional[int] = Field(default=None, primary_key=True)

    organizationID: int = Field(foreign_key="organization.id", index=True, nullable=False)

    # NULL → regra aplica-se a toda a organização
    serviceID: Optional[int] = Field(default=None, foreign_key="service.id", index=True)

    # NULL → regra aplica-se ao serviço inteiro (ou à organização se serviceID também for NULL)
    categoryID: Optional[int] = Field(default=None, foreign_key="category.id", index=True)

    priority: TicketPriorityEnum = Field(sa_column=Column(String, nullable=False))

    # Targets em horas (ex: 4.0 = 4 horas, 0.5 = 30 minutos)
    firstResponseHours: float = Field(nullable=False, gt=0)
    resolutionHours: float = Field(nullable=False, gt=0)

    isActive: bool = Field(default=True, nullable=False)

    createdAt: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updatedAt: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint(
            "organizationID",
            "serviceID",
            "categoryID",
            "priority",
            name="uq_slarule_org_service_category_priority",
        ),
    )


# ---------------------------------------------------------------------------
# DTOs
# ---------------------------------------------------------------------------

class SLARuleCreate(SQLModel):
    """
    Payload de criação de uma regra SLA.
    Se categoryID estiver preenchido, serviceID é obrigatório.
    """
    organizationID: int
    serviceID: Optional[int] = None
    categoryID: Optional[int] = None
    priority: TicketPriorityEnum
    firstResponseHours: float
    resolutionHours: float


class SLARuleUpdate(SQLModel):
    """
    Campos actualizáveis numa regra SLA existente.
    priority pode ser alterada desde que não exista outra regra activa
    com a mesma combinação (organizationID, serviceID, categoryID, priority).
    serviceID e categoryID não podem ser alterados — apagar e recriar.
    """
    priority: Optional[TicketPriorityEnum] = None
    firstResponseHours: Optional[float] = None
    resolutionHours: Optional[float] = None
    isActive: Optional[bool] = None


class SLARuleRead(SQLModel):
    id: int
    organizationID: int
    serviceID: Optional[int]
    categoryID: Optional[int]
    priority: TicketPriorityEnum
    firstResponseHours: float
    resolutionHours: float
    isActive: bool
    createdAt: datetime
    updatedAt: datetime