from typing import List, Optional, Union
from bson import ObjectId
from pydantic import BaseModel, Field, field_validator, model_validator
from datetime import datetime, timezone
from src.Enums.FormFieldTypeEnum import FormFieldTypeEnum

from pydantic.functional_validators import BeforeValidator
from typing_extensions import Annotated


PyObjectId = Annotated[str, BeforeValidator(str)]

MAX_SUBMISSION_ITEMS = 50


class FormField(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    name: str
    label: str
    type: FormFieldTypeEnum
    required: bool = False

    placeholder: Optional[str] = None
    defaultValue: Optional[str] = None
    options: Optional[List[str]] = None
    order: int = 0
    description: Optional[str] = None

    class Config:
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
        populate_by_name = True


class Form(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    organizationID: int
    serviceID: int
    categoryID: int

    name: str
    description: Optional[str] = None

    fieldIDs: List[PyObjectId] = Field(default_factory=list)

    version: int = 1
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Config:
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
        populate_by_name = True


class FormSubmissionItemDTORead(BaseModel):
    fieldID: PyObjectId
    fieldName: str
    value: Union[str, int, float, bool, dict, list, None]


class FormSubmissionItemDTOCreate(BaseModel):
    fieldID: str
    value: Union[str, int, float, bool, dict, list, None]

    @field_validator("fieldID")
    @classmethod
    def validate_field_id(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("fieldID is required")
        return value


class FormSubmission(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    formID: Optional[PyObjectId] = Field(alias="formID", default=None)
    organizationID: int
    serviceID: int
    categoryID: int

    ticketID: Optional[int] = None
    userID: str

    responses: List[FormSubmissionItemDTOCreate] = Field(default_factory=list)
    submittedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Config:
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
        populate_by_name = True


class FormFieldCreate(BaseModel):
    name: str
    label: str
    type: FormFieldTypeEnum
    required: bool = False

    placeholder: Optional[str] = None
    defaultValue: Optional[str] = None
    options: Optional[List[str]] = None
    order: int = 0
    description: Optional[str] = None


class FormFieldUpdate(BaseModel):
    label: Optional[str] = None
    type: Optional[FormFieldTypeEnum] = None
    required: Optional[bool] = None

    placeholder: Optional[str] = None
    defaultValue: Optional[str] = None
    options: Optional[List[str]] = None
    order: Optional[int] = None
    description: Optional[str] = None


class FormFieldRead(BaseModel):
    id: PyObjectId = Field(alias="_id")
    name: str
    label: str
    type: FormFieldTypeEnum
    required: bool

    placeholder: Optional[str] = None
    defaultValue: Optional[str] = None
    options: Optional[List[str]] = None
    order: int
    description: Optional[str] = None

    class Config:
        populate_by_name = True


class FormCreate(BaseModel):
    organizationID: int
    serviceID: int
    categoryID: int

    name: str
    description: Optional[str] = None

    fieldIDs: List[str]


class FormUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    fieldIDs: Optional[List[str]] = None


class FormRead(BaseModel):
    id: PyObjectId = Field(alias="_id")
    organizationID: int
    serviceID: int
    categoryID: int

    serviceName: Optional[str] = None
    categoryName: Optional[str] = None

    name: str
    description: Optional[str] = None
    fieldIDs: List[str]
    fields: Optional[List[FormFieldRead]] = None
    version: int
    createdAt: datetime
    updatedAt: datetime

    class Config:
        populate_by_name = True


class FormSubmissionCreate(BaseModel):
    formID: str
    organizationID: int
    serviceID: int
    categoryID: int
    userID: str
    responses: List[FormSubmissionItemDTOCreate]

    @field_validator("formID", "userID")
    @classmethod
    def validate_required_ids(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field is required")
        return value

    @field_validator("responses")
    @classmethod
    def validate_responses_size(cls, value: List[FormSubmissionItemDTOCreate]) -> List[FormSubmissionItemDTOCreate]:
        if len(value) > MAX_SUBMISSION_ITEMS:
            raise ValueError(f"Submission cannot contain more than {MAX_SUBMISSION_ITEMS} fields")
        return value

    @model_validator(mode="after")
    def validate_no_duplicate_field_ids(self):
        field_ids = [item.fieldID for item in self.responses]
        if len(field_ids) != len(set(field_ids)):
            raise ValueError("Submission cannot contain duplicated fields")
        return self


class FormSubmissionRead(BaseModel):
    id: PyObjectId = Field(alias="_id")

    formID: str
    organizationID: int
    serviceID: int
    categoryID: int
    userID: str

    responses: List[FormSubmissionItemDTORead]
    submittedAt: datetime

    class Config:
        populate_by_name = True


class FormSubmissionMultipartDTO(BaseModel):
    formID: str
    userID: str
    categoryID: int
    serviceID: int
    organizationID: int
    items: List[FormSubmissionItemDTOCreate]

    @field_validator("formID", "userID")
    @classmethod
    def validate_required_ids(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field is required")
        return value

    @field_validator("items")
    @classmethod
    def validate_items_size(cls, value: List[FormSubmissionItemDTOCreate]) -> List[FormSubmissionItemDTOCreate]:
        if len(value) > MAX_SUBMISSION_ITEMS:
            raise ValueError(f"Submission cannot contain more than {MAX_SUBMISSION_ITEMS} fields")
        return value

    @model_validator(mode="after")
    def validate_no_duplicate_field_ids(self):
        field_ids = [item.fieldID for item in self.items]
        if len(field_ids) != len(set(field_ids)):
            raise ValueError("Submission cannot contain duplicated fields")
        return self