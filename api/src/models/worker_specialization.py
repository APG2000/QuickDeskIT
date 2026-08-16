from datetime import datetime, timezone
from typing import Optional
from uuid import UUID
from sqlmodel import Field, SQLModel, UniqueConstraint



class WorkerProfile(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    workerID: UUID = Field(index=True, unique=True)
    workerName: str
    organizationID: int = Field(foreign_key="organization.id", index=True)
    available: bool = Field(default=True)
    unavailableUntil: Optional[datetime] = Field(default=None)
    maxWorkload: Optional[int] = Field(default=20)
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class WorkerSpecialization(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    workerID: UUID = Field(foreign_key="workerprofile.workerID", index=True)
    categoryID: int = Field(foreign_key="category.id", index=True)
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("workerID", "categoryID", name="uq_worker_category"),
    )
    

class WorkerProfileCreate(SQLModel):
    workerID: UUID
    workerName: str
    organizationID: int
    maxWorkload: Optional[int] = None


class WorkerProfileRead(SQLModel):
    id:               int
    workerID:         UUID
    workerName:       str
    organizationID:   int
    available:        bool
    unavailableUntil: Optional[datetime]
    maxWorkload:      Optional[int]
    updatedAt:        datetime


class WorkerAvailabilityUpdate(SQLModel):
    available:        bool
    unavailableUntil: Optional[datetime] = None


class WorkerProfileUpdate(SQLModel):
    maxWorkload: Optional[int] = None


class WorkerSpecializationCreate(SQLModel):
    workerID: UUID
    categoryID: int


class WorkerSpecializationRead(SQLModel):
    id: int
    workerID: UUID
    categoryID: int
    categoryName: str
    createdAt: datetime


class WorkerWithSpecializations(SQLModel):
    """DTO — worker profile + current specializations + live workload."""
    profile:          WorkerProfileRead
    specializations:  list[WorkerSpecializationRead]
    currentWorkload:  int  
    
