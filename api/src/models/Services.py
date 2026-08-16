from sqlmodel import Field, SQLModel, Column,Relationship
from sqlalchemy import JSON
from typing import Optional,TYPE_CHECKING 
from src.models.Category import CategoryResponse, FullCategoryResponse
from datetime import datetime, timezone
if TYPE_CHECKING:
    from src.models.organization import Organization
    from src.models.Category import Category

from typing import List
class Service(SQLModel, table=True):
    id:Optional[int] = Field(default=None, primary_key=True)
    organizationID:int =Field(foreign_key="organization.id")
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    createdAt: datetime = Field(default_factory = lambda: datetime.now(timezone.utc), nullable = False) # Timestamp as string , e.g., "2023-10-05T14:48:00Z" preenchido pelo sistema
    isActive: bool = Field(default=True, nullable=False)
    deletedAt: Optional[datetime] = None
    children: List["Category"] = Relationship(
        back_populates="service",
    )
    organization: "Organization" = Relationship(back_populates="services")



class ServiceCreate(SQLModel): # so usuario com a role ORG_ADMIN pode criar servicos
    name: str
    description: Optional[str] = None
    organizationID: int



class ServiceUpdate(SQLModel):
    name: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None



class ServiceResponse(SQLModel):
    id: int
    organizationID: int
    name: str
    description: Optional[str] = None
    createdAt:datetime
    icon: Optional[str] = None
    color: Optional[str] = None
    isActive: bool = True
    deletedAt: Optional[datetime] = None



class FullServiceResponse(SQLModel):
    id: int
    organizationID: int
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    createdAt: datetime
    isActive: bool = True
    deletedAt: Optional[datetime] = None
    children: List[FullCategoryResponse] = []

class ServiceCategoryFullResponse(SQLModel):
    service: Optional[ServiceResponse] = None
    categories: Optional[FullCategoryResponse] = None