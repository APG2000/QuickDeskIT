import logging
from typing import List

from fastapi import APIRouter, HTTPException, Depends, status, Form, File, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import ValidationError

from src.models.forms import (
    FormFieldCreate, FormFieldUpdate, FormFieldRead,
    FormCreate, FormUpdate, FormRead,
    FormSubmissionCreate, FormSubmissionRead,
    FormSubmissionMultipartDTO,
)
from src.services.formService import FormServices
from src.core.deps import get_mongo_db, SessionDep
from src.services.minioService import MinioService
from src.core.deps import (
    OrgAdminRequired,
    AnyRoleRequired,
)

logger = logging.getLogger(__name__)
router = APIRouter()


async def get_services(db=Depends(get_mongo_db)) -> FormServices:
    return FormServices(db)


def extract_validation_message(exc: ValidationError) -> str:
    errors = exc.errors()
    if not errors:
        return "Invalid submission payload"
    message = errors[0].get("msg", "Invalid submission payload")
    if message.startswith("Value error, "):
        message = message.removeprefix("Value error, ")
    return message


# ============================================================
# FORM FIELD ROUTES
# ============================================================

@router.post(
    "/field/create",
    response_model=FormFieldRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
async def create_field(data: FormFieldCreate, services: FormServices = Depends(get_services)):
    try:
        result = await services.fields.create_field(data)
        logger.info(
            "form_field.created field_id=%s",
            result.id,
            extra={"event": "form_field.created"},
        )
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("form_field.create_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating form field.",
        )


@router.get(
    "/fields/all",
    response_model=List[FormFieldRead],
    dependencies=[OrgAdminRequired],
)
async def list_fields(services: FormServices = Depends(get_services)):
    try:
        return await services.fields.list_fields()
    except Exception:
        logger.exception("form_field.list_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving form fields.",
        )


@router.get(
    "/fields/{fieldID}",
    response_model=FormFieldRead,
    dependencies=[OrgAdminRequired],
)
async def get_field(fieldID: str, services: FormServices = Depends(get_services)):
    try:
        field = await services.fields.get_field(fieldID)
        if not field:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form field not found.",
            )
        return field
    except HTTPException:
        raise
    except Exception:
        logger.exception("form_field.get_error field_id=%s", fieldID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving form field.",
        )


@router.put(
    "/fields/{fieldID}",
    status_code=status.HTTP_200_OK,
    dependencies=[OrgAdminRequired],
)
async def update_field(
    fieldID: str,
    data: FormFieldUpdate,
    services: FormServices = Depends(get_services),
):
    try:
        updated = await services.fields.update_field(fieldID, data)
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form field not found.",
            )
        logger.info(
            "form_field.updated field_id=%s",
            fieldID,
            extra={"event": "form_field.updated"},
        )
        return {"success": True}
    except HTTPException:
        raise
    except Exception:
        logger.exception("form_field.update_error field_id=%s", fieldID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating form field.",
        )


@router.delete(
    "/fields/{fieldID}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
async def delete_field(fieldID: str, services: FormServices = Depends(get_services)):
    try:
        deleted = await services.fields.delete_field(fieldID)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form field not found.",
            )
        logger.info(
            "form_field.deleted field_id=%s",
            fieldID,
            extra={"event": "form_field.deleted"},
        )
        return None
    except HTTPException:
        raise
    except Exception:
        logger.exception("form_field.delete_error field_id=%s", fieldID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting form field.",
        )


# ============================================================
# FORM ROUTES
# ============================================================

@router.post(
    "/create",
    response_model=FormRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
async def create_form(data: FormCreate, services: FormServices = Depends(get_services)):
    try:
        result = await services.forms.create_form(data)
        logger.info(
            "form.created form_id=%s",
            result.id,
            extra={"event": "form.created"},
        )
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("form.create_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating form.",
        )


@router.get(
    "/all",
    response_model=List[FormRead],
    dependencies=[OrgAdminRequired],
)
async def list_forms(session: SessionDep, services: FormServices = Depends(get_services)):
    try:
        return await services.forms.list_forms(session)
    except Exception:
        logger.exception("form.list_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving forms.",
        )


@router.get(
    "/category/{categoryID}",
    response_model=FormRead,
    dependencies=[AnyRoleRequired],
)
async def get_form_by_category(
    categoryID: int, services: FormServices = Depends(get_services)
):
    try:
        form = await services.forms.get_form_by_category(categoryID)
        if not form:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form not found for this category.",
            )
        return form
    except HTTPException:
        raise
    except Exception:
        logger.exception("form.get_by_category_error category_id=%s", categoryID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving form.",
        )


@router.get(
    "/{formID}",
    response_model=FormRead,
    dependencies=[OrgAdminRequired],
)
async def get_form(
    session: SessionDep,
    formID: str,
    services: FormServices = Depends(get_services),
):
    try:
        form = await services.forms.get_form(session, formID)
        if not form:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form not found.",
            )
        return form
    except HTTPException:
        raise
    except Exception:
        logger.exception("form.get_error form_id=%s", formID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving form.",
        )


@router.put(
    "/update/{formID}",
    status_code=status.HTTP_200_OK,
    dependencies=[OrgAdminRequired],
)
async def update_form(
    formID: str, data: FormUpdate, services: FormServices = Depends(get_services)
):
    try:
        updated = await services.forms.update_form(formID, data)
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form not found.",
            )
        logger.info(
            "form.updated form_id=%s",
            formID,
            extra={"event": "form.updated"},
        )
        return {"success": True}
    except HTTPException:
        raise
    except Exception:
        logger.exception("form.update_error form_id=%s", formID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating form.",
        )


@router.delete(
    "/delete/{formID}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
async def delete_form(formID: str, services: FormServices = Depends(get_services)):
    try:
        deleted = await services.forms.delete_form(formID)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form not found.",
            )
        logger.info(
            "form.deleted form_id=%s",
            formID,
            extra={"event": "form.deleted"},
        )
        return None
    except HTTPException:
        raise
    except Exception:
        logger.exception("form.delete_error form_id=%s", formID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting form.",
        )


@router.get(
    "/{formID}/fields",
    response_model=List[FormFieldRead],
    dependencies=[OrgAdminRequired],
)
async def get_fields_by_form(formID: str, services: FormServices = Depends(get_services)):
    try:
        return await services.forms.get_fields_by_form(formID)
    except Exception:
        logger.exception("form.get_fields_error form_id=%s", formID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving form fields.",
        )


# ============================================================
# FORM SUBMISSION ROUTES
# ============================================================

@router.post(
    "/submissions",
    response_model=FormSubmissionRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[AnyRoleRequired],
)
async def create_submission(
    data: FormSubmissionCreate,
    session: SessionDep,
    services=Depends(get_services),
):
    try:
        result = await services.submissions.create_submission(data, session=session)
        logger.info(
            "form_submission.created submission_id=%s form_id=%s",
            result.id, data.formID,
            extra={"event": "form_submission.created"},
        )
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("form_submission.create_error form_id=%s", getattr(data, "formID", "?"))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating form submission.",
        )


@router.get(
    "/submissions/{submissionID}",
    response_model=FormSubmissionRead,
    dependencies=[AnyRoleRequired],
)
async def get_submission(submissionID: str, services=Depends(get_services)):
    try:
        submission = await services.submissions.get_submission(submissionID)
        if not submission:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Form submission not found.",
            )
        return submission
    except HTTPException:
        raise
    except Exception:
        logger.exception("form_submission.get_error submission_id=%s", submissionID)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving form submission.",
        )


@router.post(
    "/submissions/upload",
    response_model=FormSubmissionRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[AnyRoleRequired],
)
async def create_submission_with_files(
    session: SessionDep,
    services: FormServices = Depends(get_services),
    payload: str = Form(...),
    files: List[UploadFile] = File(None),
):
    try:
        data = FormSubmissionMultipartDTO.model_validate_json(payload)
    except ValidationError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=extract_validation_message(e),
        )
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid submission payload",
        )

    try:
        result = await services.submissions.create_submission_with_files(
            submission=data,
            files=files,
            session=session,
        )
        logger.info(
            "form_submission.created_with_files submission_id=%s form_id=%s",
            result.id, data.formID,
            extra={"event": "form_submission.created_with_files"},
        )
        return result
    except HTTPException:
        raise
    except Exception:
        logger.exception("form_submission.create_with_files_error form_id=%s", getattr(data, "formID", "?"))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating form submission.",
        )


# ============================================================
# FILE ROUTES
# ============================================================

@router.get("/files/{file_key:path}")
async def get_submission_file(file_key: str):
    minio = MinioService()
    try:
        stat = minio.get_file_info(file_key)
        stream = minio.get_file_stream(file_key)
        return StreamingResponse(
            stream,
            media_type=stat.content_type or "application/octet-stream",
            headers={
                "Content-Disposition": f"inline; filename={file_key.split('/')[-1]}",
                "Content-Length": str(stat.size),
            },
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("form.file_download_error file_key=%s", file_key)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found.",
        )
