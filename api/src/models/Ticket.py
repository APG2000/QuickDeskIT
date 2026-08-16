from src.Enums import TicketVisibilityEnum
from sqlmodel import Column, Integer, String, ForeignKey , SQLModel,Field
from typing import Optional
from sqlalchemy import JSON
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.Enums.TicketVisibilityEnum import TicketVisibilityEnum
from src.Enums.TicketChangesEnum import TicketChangesEnum
from uuid import UUID
from datetime import datetime, timezone


#------------------------------------DATABASE MODELS-----------------------------     
class TicketBase(SQLModel,table=True):
    id:Optional[int]=Field(default=None,primary_key=True)
    organizationID:int=Field(foreign_key="organization.id")
    serviceID:int=Field(foreign_key="service.id")                           # id do serviço associado ao ticket 
    formID:str                                                                      # id do formulário associado ao ticket ( MongoDB_id )
    formSubmissionID:str                                                            # id da submissão do formulário associado ao ticket ( MongoDB_id )
    userID:UUID                                    # id do usuário (Keycloak) que criou o ticket
    assignedTo: Optional[UUID] = Field(default=None)                             #id do usuário(do keycloak) ao qual o ticket está atribuído esse usuario tem de ter a role WORKER 
    ticketStatus:TicketStatusEnum=Field(default=TicketStatusEnum.OPEN,sa_column=Column(String))
    ticketPriority:TicketPriorityEnum=Field(default=TicketPriorityEnum.LOW,sa_column=Column(String))
    # slaID:Optional[str]=Field(default=None, foreign_key="slas.slaID")               # id do SLA associado ao ticket                       
    categoryID:int=Field(foreign_key="category.id")                               # id da categoria do serviço associada ao ticket
    description:Optional[str]=None
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updatedAt:Optional[datetime]=None
    closedAt:Optional[datetime]=None
    isActive: bool = Field(default=True)         
    serviceName: Optional[str]=None
    categoryName: Optional[str]=None
    creatorName: Optional[str]=None
    assignedWorkerName: Optional[str] = None


class TicketResponse(SQLModel,table=True):
    id:Optional[int]=Field(default=None,primary_key=True)
    ticketId:int=Field(foreign_key="ticketbase.id")
    userID: UUID                         # id do usuário que criou o ticket (Keycloak)
    content:Optional[dict]=Field(default=None,sa_column=Column(JSON))       # Conteúdo da resposta do ticket em formato JSON
    attachments:Optional[list]=Field(default=None,sa_column=Column(JSON))   # Lista de anexos em formato JSON
    sentAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))                                                              # Data e hora em que a resposta foi enviada 
    visibility:TicketVisibilityEnum=Field(default=TicketVisibilityEnum.PUBLIC,sa_column=Column(String))   # Define se a resposta é pública ou privada

class TicketAssignment(SQLModel,table=True):
    id:Optional[int]=Field(default=None,primary_key=True)
    ticketId:int=Field(foreign_key="ticketbase.id")
    assignedTo: UUID 
    assignedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))                      # Data e hora em que o ticket foi atribuído
    unassignedAt: Optional[datetime]=None                     # Data e hora em que o ticket foi desatribuído
    assignedWorkerName: Optional[str] = None
    
class TicketHistory(SQLModel,table=True):
    id:Optional[int]=Field(default=None,primary_key=True)
    ticketId:int=Field(foreign_key="ticketbase.id")
    changedBy:UUID    # id do usuário (Keycloak) que fez a alteração
    changeType: Optional[TicketChangesEnum] =  Field(sa_column=Column(String, nullable=False))                                    # Tipo de alteração (e.g., status change, priority change)
    oldValue:Optional[str]=None                          # Valor antigo antes da alteração
    newValue:Optional[str]=None                          # Novo valor após a alteração
    changedAt:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))                                 # Data e hora em que a alteração foi feita
    changedByName: Optional[str] = None
    assignedWorkerName: Optional[str] = None


class TicketRating(SQLModel, table=True):
    ticketId: int = Field(default=None, foreign_key="ticketbase.id", primary_key=True)
    rating: int = Field(sa_column=Column(Integer, nullable=False), ge=1, le=5)
    description: Optional[str] = None
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    
    
#-------------------------------------API DTOS------------------------------------ 

class TicketCreate(SQLModel):
    organizationID:int
    serviceID:int
    formID:str
    formSubmissionID:str
    userID:UUID
    assignedTo: Optional[UUID] = None
    ticketStatus : TicketStatusEnum = TicketStatusEnum.OPEN
    ticketPriority:TicketPriorityEnum = TicketPriorityEnum.LOW
    categoryID:int
    description:Optional[str]=None
    serviceName:Optional[str]=None
    categoryName: Optional[str]=None
    creatorName: Optional[str]=None
    assignedWorkerName: Optional[str] = None
    
    
class TicketRead(SQLModel):
    id:int
    organizationID:int
    serviceID:int
    formID:str
    formSubmissionID:str
    userID:UUID
    assignedTo:Optional[UUID] = None
    ticketStatus : TicketStatusEnum
    ticketPriority:TicketPriorityEnum
    categoryID:int
    description:Optional[str]=None
    createdAt: datetime
    updatedAt:Optional[datetime]=None
    closedAt:Optional[datetime]=None
    serviceName: str
    categoryName: str
    creatorName: str
    assignedWorkerName: Optional[str] = None




    
class TicketUpdate(SQLModel):
    assignedTo:Optional[UUID]=None
    ticketStatus : Optional[TicketStatusEnum]=None
    ticketPriority:Optional[TicketPriorityEnum]=None
    description:Optional[str]=None
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    closedAt: Optional[datetime] = None
    assignedWorkerName: Optional[str] = None


class TicketResponseCreate(SQLModel):
    ticketId:int
    userID: UUID
    content:Optional[dict]=None
    attachments:Optional[list]=None
    sentAt:str
    visibility:TicketVisibilityEnum = TicketVisibilityEnum.PUBLIC
    
class TicketResponseRead(SQLModel):
    id: int
    ticketId:int
    userID: UUID
    content:Optional[dict]=None
    attachments:Optional[list]=None
    sentAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    visibility:TicketVisibilityEnum
    
class TicketResponseUpdate(SQLModel):
    content:Optional[dict]=None
    attachments:Optional[list]=None
    visibility:Optional[TicketVisibilityEnum]=None
    
class TicketAssignmentCreate(SQLModel):
    ticketId:int
    assignedTo: UUID
    assignedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    assignedWorkerName: Optional[str] = None
    adminName: Optional[str] = None


    
class TicketAssignmentRead(SQLModel):
    id:int
    ticketId:int
    assignedTo: UUID=None
    assignedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    unassignedAt: Optional[datetime]=None
    assignedWorkerName: Optional[str] = None

class TicketAssignmentUpdate(SQLModel):
    assignedTo:Optional[UUID]=None
    unassignedAt: Optional[datetime]=None
    assignedWorkerName: Optional[str] = None
    oldAssignedWorkerName: Optional[str] = None

class TicketHistoryCreate(SQLModel):
    ticketId:int
    changedBy:UUID
    changeType: TicketChangesEnum
    oldValue:Optional[str]=None
    newValue:Optional[str]=None
    changedAt:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    changedByName: Optional[str] = None
    assignedWorkerName: Optional[str] = None
    
class TicketHistoryRead(SQLModel):
    id:int
    ticketId:int
    changedBy:UUID
    changeType: TicketChangesEnum
    oldValue:Optional[str]=None
    newValue:Optional[str]=None
    changedAt:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    changedByName: Optional[str] = None
    assignedWorkerName: Optional[str] = None
    

class TicketRatingCreate(SQLModel):
    rating: int = Field(ge=1, le=5)
    description: Optional[str] = None


class TicketRatingRead(SQLModel):
    ticketId: int
    rating: int
    description: Optional[str] = None
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    category: str
    serviceName: str
    creatorName: str
    technicianName: str
    ticketCreatedAt: datetime
    ticketResolvedAt: datetime


class TicketRatingStarBreakdown(SQLModel):
    stars: int
    count: int


class TicketRatingOverviewRead(SQLModel):
    organization_id: int
    average_rating: Optional[float] = None
    total_ratings: int = 0
    ratings_by_star: list[TicketRatingStarBreakdown] = Field(default_factory=list)
    this_month_average: Optional[float] = None
    this_month_total: int = 0
    last_week_average: Optional[float] = None
    last_week_total: int = 0
    ratings: list[TicketRatingRead] = Field(default_factory=list)
    
    

class TicketStatusUpdate(SQLModel):
    new_status: TicketStatusEnum
    changed_by: UUID

class TicketPriorityUpdate(SQLModel):
    new_priority: TicketPriorityEnum
    changed_by: UUID

class TicketDescriptionUpdate(SQLModel):
    description: str
    changed_by: UUID

class TicketCategoryUpdate(SQLModel):
    category_id: int
    changed_by: UUID

class TicketServiceUpdate(SQLModel):
    service_id: int
    changed_by: UUID
