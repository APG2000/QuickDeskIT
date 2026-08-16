from sqlmodel import Field, SQLModel,Relationship
from datetime import datetime
from typing import Optional
from src.Enums.RoleEnum import RoleEnum
from uuid import UUID
from typing import List


class UserCreate(SQLModel):
    username: str
    email: str
    firstName: str
    lastName: str
    enabled: bool = True
    emailVerified: bool = False
    password: str
    role: Optional[RoleEnum] = RoleEnum.USER  
    organizationID: Optional[int] = None
    

class UserResponse(SQLModel):
    """Modelo de resposta para usuário criado (sem credentials)"""
    userID: str
    username: str
    email: str
    firstName: str
    lastName: str
    enabled: bool
    emailVerified: bool
    attributes: Optional[dict] = None
    role : Optional[RoleEnum] = None
    


class UserUpdate(SQLModel):
    userId:str
    email: Optional[str] = None
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    enabled: Optional[bool] = None
    emailVerified: Optional[bool] = None
    

class UserRoleResponse(SQLModel):
    userID: str
    role: Optional[RoleEnum] = None
  