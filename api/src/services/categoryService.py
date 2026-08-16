from sqlmodel import Session, select
from sqlalchemy.exc import NoResultFound
from sqlalchemy.orm import selectinload

from src.models.Category import CategoryCreate, CategoryUpdate, CategoryResponse, Category, FullCategoryResponse
from src.models.Services import Service
from src.Enums.TicketPriorityEnum import TicketPriorityEnum
import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

class CategoryService:

        @staticmethod
        def _deactivate_category_subtree(*, session: Session, root_category_id: int, now: datetime) -> None:
                stack = [root_category_id]

                while stack:
                        current_id = stack.pop()

                        current = session.get(Category, current_id)
                        if not current or not current.isActive:
                                continue

                        current.isActive = False
                        current.deletedAt = now
                        session.add(current)

                        child_ids = session.exec(
                                select(Category.id).where(
                                        Category.parentID == current_id,
                                        Category.isActive == True,
                                )
                        ).all()
                        stack.extend(child_ids)

        @staticmethod
        def _filter_active_tree(category: FullCategoryResponse) -> FullCategoryResponse:
                category.children = [
                        CategoryService._filter_active_tree(child)
                        for child in category.children
                        if child.isActive
                ]
                return category

        def create_category(self, *, session: Session,data: CategoryCreate) -> CategoryResponse:

                try:
                        
                        new_category = Category(
                                serviceID=data.serviceID,
                                parentID=data.parentID,
                                description=data.description,
                                name=data.name,
                                defaultTicketPriority=data.defaultTicketPriority,
                        )

                        service = session.get(Service, data.serviceID)
                        if not service or not service.isActive:
                                logger.warning("category.create_invalid_service service_id=%s", data.serviceID)
                                return None

                        if data.parentID is not None:
                                parent = session.get(Category, data.parentID)
                                if parent and parent.isActive:
                                        parent.defaultTicketPriority = TicketPriorityEnum.LOW
                                        session.add(parent)
                                else:
                                        logger.warning("category.create_invalid_parent parent_id=%s", data.parentID)
                                        return None
                        session.add(new_category)
                        session.commit()
                        session.refresh(new_category)
                        return CategoryResponse.from_orm(new_category)
                except Exception as e:
                        logger.exception("category.create_error")
                        return None



            
        def update_category(self, *, session: Session, data: CategoryUpdate) -> CategoryResponse | None:
                try:
                        category = session.exec(
                                select(Category).where(Category.id == data.id, Category.isActive == True)
                        ).one()
                        if data.parentID is not None:
                                category.parentID = data.parentID
                                parent = session.get(Category, data.parentID)
                                if parent and parent.isActive:
                                        parent.defaultTicketPriority = TicketPriorityEnum.LOW
                                        session.add(parent)
                                else:
                                        logger.warning("category.update_invalid_parent parent_id=%s", data.parentID)
                                        return None
                        if data.description is not None:
                                category.description = data.description
                        if data.name is not None:
                                category.name = data.name
                        if data.defaultTicketPriority is not None:
                                has_children = session.exec(
                                        select(Category.id).where(Category.parentID == category.id)
                                ).first() is not None
                                category.defaultTicketPriority = (
                                        TicketPriorityEnum.LOW
                                        if has_children
                                        else data.defaultTicketPriority
                                )
                        session.add(category)
                        session.commit()
                        session.refresh(category)
                        return CategoryResponse.from_orm(category)
                except NoResultFound:
                        logger.warning("category.not_found category_id=%s", data.id)
                        return None
                
                      
        def delete_category(self, *, session: Session, category_id: int) -> bool:
                category = session.get(Category, category_id)

                if not category or not category.isActive:
                        return False

                try:
                        now = datetime.now(timezone.utc)
                        self._deactivate_category_subtree(
                                session=session,
                                root_category_id=category_id,
                                now=now,
                        )
                        session.commit()
                        return True

                except Exception as e:
                        session.rollback()
                        logger.exception("category.delete_error category_id=%s", category_id)
                        raise Exception(f"Failed to delete category: {e}")   

        def get_category(self, *, session: Session, category_id: int) -> FullCategoryResponse | None:
                try:
                        stmt = select(Category).where(
                                Category.id == category_id,
                                Category.isActive == True,
                        ).options(
                                selectinload(Category.children),
                                selectinload(Category.parent)
                        )
                        category = session.exec(stmt).one()
                        dto = FullCategoryResponse.from_orm(category)
                        return self._filter_active_tree(dto)
                except NoResultFound:
                        logger.warning("category.not_found category_id=%s", category_id)
                        return None


        def get_categories_by_service_id(self, *, session: Session, service_id: int) -> list[CategoryResponse]:
                categories = session.exec(
                        select(Category).where(
                                Category.serviceID == service_id,
                                Category.isActive == True,
                        )
                ).all()
                return [CategoryResponse.from_orm(cat) for cat in categories]


        def get_categories_by_parent_id(self, *, session: Session, parent_id: int) -> list[CategoryResponse]:
                categories = session.exec(
                        select(Category).where(
                                Category.parentID == parent_id,
                                Category.isActive == True,
                        )
                ).all()
                return [CategoryResponse.from_orm(cat) for cat in categories]



        def get_all_categories(self, *, session: Session) -> list[FullCategoryResponse]:
                stmt = select(Category).where(Category.isActive == True).options(
                        selectinload(Category.children),
                        selectinload(Category.parent)
                )
                categories = session.exec(stmt).all()
                return [
                        self._filter_active_tree(FullCategoryResponse.from_orm(cat))
                        for cat in categories
                ]
