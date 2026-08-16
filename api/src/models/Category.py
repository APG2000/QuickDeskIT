from sqlmodel import Field, SQLModel, Column, Relationship
from sqlalchemy import JSON, String
from typing import Optional, TYPE_CHECKING, List
from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from datetime import datetime
if TYPE_CHECKING:
    from src.models.Services import Service

class Category(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    serviceID: int = Field(foreign_key="service.id")
    parentID: Optional[int] = Field(default=None, foreign_key="category.id")
    name: str
    icon: Optional[str] = None
    color: Optional[str] = None
    description: Optional[str] = None
    isActive: bool = Field(default=True, nullable=False)
    deletedAt: Optional[datetime] = None
    defaultTicketPriority: TicketPriorityEnum = Field(
        default=TicketPriorityEnum.LOW,
        sa_column=Column(String, nullable=False),
    )

    service: "Service" = Relationship(back_populates="children")
    children: List["Category"] = Relationship(
        back_populates="parent",
        sa_relationship_kwargs={
            "foreign_keys": "[Category.parentID]"
        }
    )
    parent: Optional["Category"] = Relationship(
        back_populates="children",
        sa_relationship_kwargs={
            "foreign_keys": "[Category.parentID]",
            "remote_side": "[Category.id]"
        }
    )






class CategoryCreate(SQLModel):
    serviceID: int
    parentID: Optional[int] = None
    description: Optional[str] = None
    name: str
    defaultTicketPriority: TicketPriorityEnum = TicketPriorityEnum.LOW


class CategoryUpdate(SQLModel):
    id: int
    parentID: Optional[int] = None
    description: Optional[str] = None
    name: Optional[str] = None
    defaultTicketPriority: Optional[TicketPriorityEnum] = None

class CategoryResponse(SQLModel):
    id: int
    serviceID: int
    parentID: Optional[int] = None
    description: Optional[str] = None
    name: str
    icon: Optional[str] = None
    color: Optional[str] = None
    isActive: bool = True
    deletedAt: Optional[datetime] = None
    defaultTicketPriority: TicketPriorityEnum = TicketPriorityEnum.LOW

class FullCategoryResponse(SQLModel):
    id: int
    serviceID: int
    parentID: Optional[int] = None
    description: Optional[str] = None
    name: str
    icon: Optional[str] = None
    color: Optional[str] = None
    isActive: bool = True
    deletedAt: Optional[datetime] = None
    defaultTicketPriority: TicketPriorityEnum = TicketPriorityEnum.LOW
    children: List["FullCategoryResponse"] = []
    #parent: Optional["CategoryResponse"] = None

