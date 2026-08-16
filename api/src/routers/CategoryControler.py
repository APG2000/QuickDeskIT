import logging
from fastapi import APIRouter, HTTPException, status
from src.models.Category import CategoryCreate, CategoryUpdate, CategoryResponse, FullCategoryResponse
from src.services.categoryService import CategoryService
from src.core.deps import (
    SessionDep,
    OrgAdminRequired,
    AnyRoleRequired,
)

logger = logging.getLogger(__name__)
router = APIRouter()
categoryService = CategoryService()


@router.post("/create",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[OrgAdminRequired],
)
def create_category(session: SessionDep, category_create: CategoryCreate):
    try:
        cat = categoryService.create_category(session=session, data=category_create)
        logger.info("category.created category_id=%s name=%s", cat.id, category_create.name,
                    extra={"event": "category.created", "category_id": cat.id})
        return cat
    except HTTPException:
        raise
    except Exception:
        logger.exception("category.create_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while creating category.",
        )


@router.put(
    "/update",
    response_model=CategoryResponse,
    dependencies=[OrgAdminRequired],
)
def update_category(session: SessionDep, category_update: CategoryUpdate):
    try:
        updated = categoryService.update_category(session=session, data=category_update)
        logger.info("category.updated category_id=%s", category_update.id,
                    extra={"event": "category.updated", "category_id": category_update.id})
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Category not found.",
            )
        return updated
    except HTTPException:
        raise
    except Exception:
        logger.exception("category.update_error category_id=%s", getattr(category_update, "id", "?"))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while updating category.",
        )


@router.get(
    "/all",
    response_model=list[FullCategoryResponse],
    dependencies=[AnyRoleRequired],
)
def get_all_categories(session: SessionDep):
    """Returns all categories. An empty list is a valid 200 response."""
    try:
        return categoryService.get_all_categories(session=session)
    except Exception:
        logger.exception("category.list_error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving categories.",
        )


@router.get(
    "/{category_id}",
    response_model=FullCategoryResponse,
    dependencies=[AnyRoleRequired],
)
def get_category_by_id(session: SessionDep, category_id: int):
    try:
        category = categoryService.get_category(session=session, category_id=category_id)
        if not category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Category not found.",
            )
        return category
    except HTTPException:
        raise
    except Exception:
        logger.exception("category.get_error category_id=%s", category_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving category.",
        )


@router.delete(
    "/delete/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[OrgAdminRequired],
)
def delete_category(session: SessionDep, category_id: int):
    try:
        deleted = categoryService.delete_category(session=session, category_id=category_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Category not found.",
            )
        return None  
    except HTTPException:
        raise
    except Exception:
        logger.exception("category.delete_error category_id=%s", category_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while deleting category.",
        )


@router.get(
    "/service/{service_id}",
    response_model=list[CategoryResponse],
    dependencies=[AnyRoleRequired],
)
def get_categories_by_service_id(session: SessionDep, service_id: int):
    """Returns categories for a service. An empty list is a valid 200 response."""
    try:
        return categoryService.get_categories_by_service_id(session=session, service_id=service_id)
    except Exception:
        logger.exception("category.list_by_service_error service_id=%s", service_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving categories by service.",
        )


@router.get(
    "/category/parent_id/{parent_id}",
    response_model=list[CategoryResponse],
    dependencies=[AnyRoleRequired],
)
def get_categories_by_parent_id(session: SessionDep, parent_id: int):
    """Returns subcategories. An empty list is a valid 200 response."""
    try:
        return categoryService.get_categories_by_parent_id(session=session, parent_id=parent_id)
    except Exception:
        logger.exception("category.list_by_parent_error parent_id=%s", parent_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while retrieving subcategories.",
        )