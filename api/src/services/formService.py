from datetime import datetime, timezone
from typing import Optional, List
from bson import ObjectId
from fastapi import UploadFile, HTTPException, status
import re

from src.Enums.FormFieldTypeEnum import FormFieldTypeEnum
from src.models.forms import Form, FormField, FormSubmission
from src.models.forms import FormFieldCreate, FormFieldUpdate, FormFieldRead
from src.models.forms import FormCreate, FormUpdate, FormRead
from src.models.forms import (
    FormSubmissionCreate,
    FormSubmissionRead,
    FormSubmissionItemDTOCreate,
    FormSubmissionItemDTORead,
    FormSubmissionMultipartDTO,
)
from src.core.deps import SessionDep
from src.models.Ticket import TicketCreate
from src.services.TicketServices import TicketBaseService
from src.services.minioService import MinioService
from src.services.userService import UserService
from src.services.servicesService import ServicesService
from src.services.categoryService import CategoryService
from src.utils import validate_file_type

import logging
from src.services.autoAssignmentService import AutoAssignmentService
from src.services.TicketServices import TicketAssignmentService
from src.models.Ticket import TicketAssignmentCreate

logger = logging.getLogger(__name__)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_TEXT_VALUE_LENGTH = 200
MAX_TEXTAREA_VALUE_LENGTH = 2000
MAX_EMAIL_VALUE_LENGTH = 254
MAX_SELECT_VALUE_LENGTH = 120
MAX_DATE_VALUE_LENGTH = 30


class SubmissionValidationError(Exception):
    pass


class FormServices:
    def __init__(self, db):
        self.fields = FormFieldService(db["form_fields"])
        self.forms = FormService(db["forms"], db["form_fields"])
        self.submissions = FormSubmissionService(
            db["form_submissions"], db["forms"], db["form_fields"], formService=self.forms
        )


class FormFieldService:

    def __init__(self, collection):
        self.collection = collection

    async def create_field(self, data: FormFieldCreate) -> FormFieldRead:
        field = FormField(**data.model_dump())
        result = await self.collection.insert_one(field.model_dump(by_alias=True, exclude_none=True))
        field.id = str(result.inserted_id)
        return FormFieldRead(**field.model_dump(by_alias=True, exclude_unset=False))

    async def get_field(self, fieldID: str) -> Optional[FormFieldRead]:
        doc = await self.collection.find_one({"_id": ObjectId(fieldID)})
        return FormFieldRead(**doc) if doc else None

    async def list_fields(self) -> List[FormFieldRead]:
        cursor = self.collection.find()
        return [FormFieldRead(**doc) async for doc in cursor]

    async def update_field(self, fieldID: str, data: FormFieldUpdate) -> bool:
        update = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await self.collection.update_one(
            {"_id": ObjectId(fieldID)}, {"$set": update}
        )
        return result.modified_count > 0

    async def delete_field(self, fieldID: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(fieldID)})
        return result.deleted_count > 0


class FormService:
    servicesService: ServicesService = ServicesService()
    categoryService: CategoryService = CategoryService()

    def __init__(self, forms, fields):
        self.forms = forms
        self.fields = fields

    async def create_form(self, data: FormCreate) -> FormRead:
        form = Form(**data.model_dump())
        result = await self.forms.insert_one(form.model_dump(by_alias=True, exclude_none=True))
        form.id = str(result.inserted_id)
        return FormRead(**form.model_dump(by_alias=True, exclude_unset=False))

    async def get_form(self, session: SessionDep, formID: str) -> Optional[FormRead]:
        doc = await self.forms.find_one({"_id": ObjectId(formID)})
        if not doc:
            return None

        try:
            service = self.servicesService.get_service(session=session, service_id=doc.get("serviceID"))
            doc["serviceName"] = service.name if service else None
        except Exception:
            doc["serviceName"] = None

        try:
            category = self.categoryService.get_category(session=session, category_id=doc.get("categoryID"))
            doc["categoryName"] = category.name if category else None
        except Exception:
            doc["categoryName"] = None

        fields_ids = doc.get("fieldIDs", [])
        if fields_ids:
            fields = []
            for fid in fields_ids:
                fdoc = await self.fields.find_one({"_id": ObjectId(fid)})
                if fdoc:
                    fields.append(FormFieldRead(**fdoc))
            doc["fields"] = fields

        return FormRead(**doc)

    async def get_form_by_category(self, categoryID: int) -> Optional[FormRead]:
        doc = await self.forms.find_one({"categoryID": categoryID})
        fields_ids = doc.get("fieldIDs", []) if doc else []
        if doc and fields_ids:
            fields = []
            for fid in fields_ids:
                fdoc = await self.fields.find_one({"_id": ObjectId(fid)})
                if fdoc:
                    fields.append(FormFieldRead(**fdoc))
            doc["fields"] = fields
        return FormRead(**doc) if doc else None

    async def update_form(self, formID: str, data: FormUpdate) -> bool:
        update = {k: v for k, v in data.model_dump().items() if v is not None}
        update["updatedAt"] = datetime.now(timezone.utc)
        result = await self.forms.update_one(
            {"_id": ObjectId(formID)}, {"$set": update}
        )
        return result.modified_count > 0

    async def delete_form(self, formID: str) -> bool:
        result = await self.forms.delete_one({"_id": ObjectId(formID)})
        return result.deleted_count > 0

    async def list_forms(self, session: SessionDep) -> List[FormRead]:
        cursor = self.forms.find()
        forms = []
        async for doc in cursor:
            try:
                service = self.servicesService.get_service(session=session, service_id=doc.get("serviceID"))
                doc["serviceName"] = service.name if service else None
            except Exception:
                doc["serviceName"] = None

            try:
                category = self.categoryService.get_category(session=session, category_id=doc.get("categoryID"))
                doc["categoryName"] = category.name if category else None
            except Exception:
                doc["categoryName"] = None

            fields_ids = doc.get("fieldIDs", [])
            if fields_ids:
                fields = []
                for fid in fields_ids:
                    fdoc = await self.fields.find_one({"_id": ObjectId(fid)})
                    if fdoc:
                        fields.append(FormFieldRead(**fdoc))
                doc["fields"] = fields

            forms.append(FormRead(**doc))
        return forms

    async def get_fields_by_form(self, formID: str) -> List[FormFieldRead]:
        doc = await self.forms.find_one({"_id": ObjectId(formID)})
        if not doc:
            return []

        form = FormRead(**doc)
        fields = []
        for fid in form.fieldIDs:
            fdoc = await self.fields.find_one({"_id": ObjectId(fid)})
            if fdoc:
                fields.append(FormFieldRead(**fdoc))
        return fields


class FormSubmissionService:

    def __init__(self, submissions, forms, fields, formService: FormService = None):
        self.submissions = submissions
        self.forms = forms
        self.fields = fields
        self.formService = formService
        self.userService = UserService()
        self.serviceService = ServicesService()
        self.categoryService = CategoryService()
        self.ticketService = TicketBaseService()

    async def enrich_submission_responses(self, responses: List) -> List[FormSubmissionItemDTORead]:
        enriched_responses = []
        for response in responses:
            field_id = response.get("fieldID") if isinstance(response, dict) else response.fieldID
            field_id_obj = ObjectId(field_id) if isinstance(field_id, str) else field_id
            field_doc = await self.fields.find_one({"_id": field_id_obj})
            field_name = field_doc.get("name") if field_doc else "Unknown"

            enriched_responses.append(
                FormSubmissionItemDTORead(
                    fieldID=str(field_id_obj),
                    fieldName=field_name,
                    value=response.get("value") if isinstance(response, dict) else response.value,
                )
            )
        return enriched_responses

    def _is_blank(self, value) -> bool:
        return value is None or (isinstance(value, str) and not value.strip())

    def _clean_text(self, value: str) -> str:
        return value.strip()

    def _validate_field_value(self, field, value) -> None:
        label = field.label or field.name or "Field"

        if field.type == FormFieldTypeEnum.FILE:
            return

        if self._is_blank(value):
            if field.required:
                raise SubmissionValidationError(f"{label} is required")
            return

        if field.type == FormFieldTypeEnum.TEXT:
            if not isinstance(value, str):
                raise SubmissionValidationError(f"{label} must be a string")
            if len(self._clean_text(value)) > MAX_TEXT_VALUE_LENGTH:
                raise SubmissionValidationError(
                    f"{label} cannot exceed {MAX_TEXT_VALUE_LENGTH} characters"
                )
            return

        if field.type == FormFieldTypeEnum.TEXTAREA:
            if not isinstance(value, str):
                raise SubmissionValidationError(f"{label} must be a string")
            if len(self._clean_text(value)) > MAX_TEXTAREA_VALUE_LENGTH:
                raise SubmissionValidationError(
                    f"{label} cannot exceed {MAX_TEXTAREA_VALUE_LENGTH} characters"
                )
            return

        if field.type == FormFieldTypeEnum.EMAIL:
            if not isinstance(value, str):
                raise SubmissionValidationError(f"{label} must be a string")
            cleaned = self._clean_text(value)
            if len(cleaned) > MAX_EMAIL_VALUE_LENGTH:
                raise SubmissionValidationError(
                    f"{label} cannot exceed {MAX_EMAIL_VALUE_LENGTH} characters"
                )
            if cleaned and not EMAIL_RE.fullmatch(cleaned):
                raise SubmissionValidationError(f"{label} must be a valid email")
            return

        if field.type == FormFieldTypeEnum.SELECT:
            if not isinstance(value, str):
                raise SubmissionValidationError(f"{label} must be a string")
            cleaned = self._clean_text(value)
            if len(cleaned) > MAX_SELECT_VALUE_LENGTH:
                raise SubmissionValidationError(
                    f"{label} cannot exceed {MAX_SELECT_VALUE_LENGTH} characters"
                )
            if cleaned not in (field.options or []):
                raise SubmissionValidationError(f"{label} contains an invalid option")
            return

        if field.type == FormFieldTypeEnum.CHECKBOX:
            if not isinstance(value, bool):
                raise SubmissionValidationError(f"{label} must be a boolean")
            return

        if field.type == FormFieldTypeEnum.DATE:
            if not isinstance(value, str):
                raise SubmissionValidationError(f"{label} must be a string")
            cleaned = self._clean_text(value)
            if len(cleaned) > MAX_DATE_VALUE_LENGTH:
                raise SubmissionValidationError(f"{label} has an invalid date value")
            return

    async def _validate_related_entities(
        self,
        *,
        user_id: str,
        service_id: int,
        category_id: int,
        session: SessionDep,
    ):
        user = self.userService.get_user_from_keycloak(user_id=user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        service = self.serviceService.get_service(session=session, service_id=service_id)
        if not service:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")

        category = self.categoryService.get_category(session=session, category_id=category_id)
        if not category:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

        return user, service, category

    async def validate_submission(self, data: FormSubmissionCreate) -> None:
        form_doc = await self.forms.find_one({"_id": ObjectId(data.formID)})
        if not form_doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form not found")

        form_fields = await self.formService.get_fields_by_form(data.formID)
        field_map = {str(field.id): field for field in form_fields}

        submitted_ids = [str(item.fieldID) for item in data.responses]
        if len(submitted_ids) != len(set(submitted_ids)):
            raise SubmissionValidationError("Submission cannot contain duplicated fields")

        for item in data.responses:
            field = field_map.get(str(item.fieldID))
            if not field:
                raise SubmissionValidationError(
                    f"Field {item.fieldID} does not belong to form {data.formID}"
                )
            self._validate_field_value(field, item.value)

        for field in form_fields:
            if field.required and field.type != FormFieldTypeEnum.FILE:
                if str(field.id) not in submitted_ids:
                    raise SubmissionValidationError(f"{field.label} is required")

    async def create_submission(self, data: FormSubmissionCreate, session: SessionDep) -> FormSubmissionRead:
        user, service, category = await self._validate_related_entities(
            user_id=data.userID,
            service_id=data.serviceID,
            category_id=data.categoryID,
            session=session,
        )

        try:
            await self.validate_submission(data)
        except SubmissionValidationError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e),
            )

        submission = FormSubmission(**data.model_dump())

        submission_dict = submission.model_dump(by_alias=True, exclude_none=True)
        submission_dict["formID"] = ObjectId(submission_dict["formID"])
        for response in submission_dict.get("responses", []):
            if "fieldID" in response:
                response["fieldID"] = ObjectId(response["fieldID"])

        result = await self.submissions.insert_one(submission_dict)
        submission.id = str(result.inserted_id)

        form = await self.formService.get_form(session, data.formID)
        form_description = form.description if form else "No description"

        try:
            ticket = TicketCreate(
                organizationID=submission.organizationID,
                serviceID=submission.serviceID,
                formID=str(submission.formID),
                formSubmissionID=str(submission.id),
                categoryID=submission.categoryID,
                userID=submission.userID,
                title=f"New ticket created for form {data.formID}",
                createdAt=datetime.now(timezone.utc),
                description=form_description,
                serviceName=service.name,
                categoryName=category.name,
                creatorName=f"{user.firstName} {user.lastName}",
            )
            created_ticket = await self.ticketService.create_ticket(session=session, data=ticket)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ticket creation failed: {str(e)}",
            )

        if created_ticket:
            await self.auto_assign_ticket(session=session, ticket=created_ticket)

        enriched_responses = await self.enrich_submission_responses(submission.responses)

        return FormSubmissionRead(
            id=submission.id,
            formID=str(submission.formID),
            organizationID=submission.organizationID,
            serviceID=submission.serviceID,
            categoryID=submission.categoryID,
            userID=submission.userID,
            responses=enriched_responses,
            submittedAt=submission.submittedAt,
        )

    async def get_submission(self, submissionID: str) -> Optional[FormSubmissionRead]:
        doc = await self.submissions.find_one({"_id": ObjectId(submissionID)})
        if not doc:
            return None

        enriched_responses = await self.enrich_submission_responses(doc.get("responses", []))

        return FormSubmissionRead(
            id=doc["_id"],
            formID=str(doc["formID"]),
            organizationID=doc["organizationID"],
            serviceID=doc["serviceID"],
            categoryID=doc["categoryID"],
            userID=doc["userID"],
            responses=enriched_responses,
            submittedAt=doc.get("submittedAt", datetime.now(timezone.utc)),
        )

    async def attach_ticket(self, submissionID: str, ticketID: int) -> bool:
        result = await self.submissions.update_one(
            {"_id": ObjectId(submissionID)},
            {"$set": {"ticketID": ticketID}}
        )
        return result.modified_count > 0

    async def auto_assign_ticket(self, session, ticket) -> None:
        try:
            result = AutoAssignmentService().find_best_worker(
                session=session,
                category_id=ticket.categoryID,
                organization_id=ticket.organizationID,
            )
            if result is None:
                logger.warning(
                    "[auto-assign] Ticket %s (category=%s, org=%s): no worker available — ticket created without assignment.",
                    ticket.id, ticket.categoryID, ticket.organizationID,
                )
                return

            worker_id, worker_name = result
            await TicketAssignmentService().assign_ticket(
                session=session,
                data=TicketAssignmentCreate(
                    ticketId=ticket.id,
                    assignedTo=worker_id,
                    assignedWorkerName=worker_name,
                    adminName=None,
                ),
            )
            logger.info(
                "[auto-assign] Ticket %s assigned to %s (%s)",
                ticket.id, worker_name, worker_id,
            )
        except Exception:
            logger.exception(
                "[auto-assign] Error assigning ticket %s — remains unassigned.",
                getattr(ticket, "id", "?"),
            )

    async def create_submission_with_files(
        self,
        submission: FormSubmissionMultipartDTO,
        files: List[UploadFile],
        session: SessionDep,
    ) -> FormSubmissionRead:
        form = await self.formService.get_form(session, submission.formID)
        if not form:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Form not found")

        form_fields = await self.formService.get_fields_by_form(submission.formID)
        field_map = {str(field.id): field for field in form_fields}

        submitted_ids = [str(item.fieldID) for item in submission.items]
        if len(submitted_ids) != len(set(submitted_ids)):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Submission cannot contain duplicated fields",
            )

        for item in submission.items:
            field = field_map.get(str(item.fieldID))
            if not field:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Field {item.fieldID} does not belong to form {submission.formID}",
                )

        user, service, category = await self._validate_related_entities(
            user_id=submission.userID,
            service_id=submission.serviceID,
            category_id=submission.categoryID,
            session=session,
        )

        non_file_items = []
        file_items = []

        for item in submission.items:
            field = field_map[str(item.fieldID)]
            if field.type == FormFieldTypeEnum.FILE:
                file_items.append(item)
            else:
                non_file_items.append(item)

        for item in non_file_items:
            field = field_map[str(item.fieldID)]
            try:
                self._validate_field_value(field, item.value)
            except SubmissionValidationError as e:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=str(e),
                )

        valid_files = [f for f in (files or []) if getattr(f, "filename", None)]

        if len(valid_files) != len(file_items):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Each submitted file field must have exactly one uploaded file",
            )

        submitted_file_ids = {str(item.fieldID) for item in file_items}

        for field in form_fields:
            if not field.required:
                continue

            field_id = str(field.id)

            if field.type == FormFieldTypeEnum.FILE:
                if field_id not in submitted_file_ids:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail=f"{field.label} is required",
                    )
            else:
                if field_id not in submitted_ids:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail=f"{field.label} is required",
                    )

        file_iter = iter(valid_files)
        minio = MinioService()
        processed_items = []

        for item in submission.items:
            field = field_map[str(item.fieldID)]

            if field.type != FormFieldTypeEnum.FILE:
                processed_items.append(item)
                continue

            upload = next(file_iter, None)
            if upload is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Missing file for field {item.fieldID}",
                )

            validate_file_type(upload)

            content = await upload.read()
            size = len(content)

            object_name = minio.upload_form_file(
            content=content,
            filename=upload.filename,
            folder=f"forms/{submission.formID}/submissions",
            content_type=upload.content_type,
        )

            processed_items.append(
                FormSubmissionItemDTOCreate(
                    fieldID=item.fieldID,
                    value={
                        "fileKey": object_name,
                        "fileName": upload.filename,
                        "mimeType": upload.content_type,
                        "size": size,
                    },
                )
            )

        final_submission = FormSubmissionCreate(
            formID=submission.formID,
            userID=submission.userID,
            categoryID=submission.categoryID,
            serviceID=submission.serviceID,
            organizationID=submission.organizationID,
            responses=processed_items,
        )

        try:
            await self.validate_submission(final_submission)
        except SubmissionValidationError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(e),
            )

        submission_model = FormSubmission(**final_submission.model_dump())

        submission_dict = submission_model.model_dump(by_alias=True, exclude_none=True)
        submission_dict["formID"] = ObjectId(submission_dict["formID"])
        for response in submission_dict.get("responses", []):
            if "fieldID" in response:
                response["fieldID"] = ObjectId(response["fieldID"])

        result = await self.submissions.insert_one(submission_dict)
        submission_model.id = str(result.inserted_id)

        form_description = form.description or "No description"

        try:
            ticket = TicketCreate(
                organizationID=submission_model.organizationID,
                serviceID=submission_model.serviceID,
                formID=str(submission_model.formID),
                formSubmissionID=str(submission_model.id),
                categoryID=submission_model.categoryID,
                userID=submission_model.userID,
                title=f"New Ticket for form {submission.formID}",
                createdAt=datetime.now(timezone.utc),
                description=form_description,
                serviceName=service.name,
                categoryName=category.name,
                creatorName=f"{user.firstName} {user.lastName}",
            )
            created_ticket = await self.ticketService.create_ticket(session=session, data=ticket)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ticket creation failed: {str(e)}",
            )

        if created_ticket:
            await self.auto_assign_ticket(session=session, ticket=created_ticket)

        enriched_responses = await self.enrich_submission_responses(submission_model.responses)

        return FormSubmissionRead(
            id=submission_model.id,
            formID=str(submission_model.formID),
            organizationID=submission_model.organizationID,
            serviceID=submission_model.serviceID,
            categoryID=submission_model.categoryID,
            userID=submission_model.userID,
            responses=enriched_responses,
            submittedAt=submission_model.submittedAt,
        )