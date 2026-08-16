from sqlmodel import SQLModel, Field
from src.Enums.RoleEnum import RoleEnum


class Role(SQLModel):
    name: RoleEnum
    
