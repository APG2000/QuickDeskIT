from sqlmodel import SQLModel, Field, Relationship
from datetime import datetime, timezone
from typing import List, TYPE_CHECKING
from uuid import UUID
from src.models.Services import ServiceResponse
if TYPE_CHECKING:
    from src.models.Services import Service

class Organization(SQLModel, table = True):
    id : int | None = Field(default = None, primary_key = True)
    name : str
    email : str
    created_at : datetime = Field(default_factory = lambda: datetime.now(timezone.utc), nullable = False)
    services: List["Service"] = Relationship(back_populates="organization")
    

class OrganizationCreate(SQLModel):
    name : str
    email : str
    
class OrganizationUpdate(SQLModel):
    name : str | None = None
    email : str | None = None



class OrganizationResponse(SQLModel):
    """Modelo de resposta que inclui os usuários da organização"""
    id: int
    name: str
    email: str
    created_at: datetime
    services: List[ServiceResponse] = []                                                                                     