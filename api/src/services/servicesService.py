from sqlmodel import Session, select
from typing import List, Optional
from sqlalchemy.orm import selectinload
from datetime import datetime, timezone

from src.models.Services import (
    Service,
    ServiceCreate,
    ServiceUpdate,
    FullServiceResponse
)

from src.models.Category import Category


class ServicesService:

    # ============================================================
    # MÉTODO PRIVADO - CONVERTE PARA DTO E FILTRA HIERARQUIA
    # ============================================================

    @staticmethod
    def _to_catalog_dto(service: Service) -> FullServiceResponse:
        """
        Converte Service (ORM) → FullServiceResponse (DTO)
        e filtra apenas categorias de nível 2 no root.

        ⚠ NÃO altera service.children (ORM)
        """

        # Converte ORM para DTO (Pydantic)
        dto = FullServiceResponse.model_validate(service, from_attributes=True)

        def _filter_active_categories(categories: list):
            filtered = []
            for category in categories:
                if not getattr(category, "isActive", True):
                    continue
                if getattr(category, "children", None):
                    category.children = _filter_active_categories(category.children)
                filtered.append(category)
            return filtered

        if dto.children:
            dto.children = _filter_active_categories(dto.children)

        if dto.children:
            # Mantém apenas categorias nível 2 (parentID == None)
            dto.children = [
                category for category in dto.children
                if category.parentID is None
            ]

        return dto

    # ============================================================
    # CREATE
    # ============================================================

    def create_service(self, session: Session, data: ServiceCreate) -> Service:
        try:
            new_service = Service(
                name=data.name,
                description=data.description,
                organizationID=data.organizationID
            )

            session.add(new_service)
            session.commit()
            session.refresh(new_service)

            return new_service

        except Exception as e:
            session.rollback()
            raise Exception(f"Failed to create service: {e}")

    # ============================================================
    # GET SINGLE SERVICE
    # ============================================================

    def get_service(
        self,
        session: Session,
        service_id: int
    ) -> Optional[FullServiceResponse]:

        query = (
            select(Service)
            .where(Service.id == service_id, Service.isActive == True)
            .options(
                selectinload(Service.children)
                .selectinload(Category.children),
                selectinload(Service.children)
                .selectinload(Category.parent)
            )
        )

        service = session.exec(query).first()

        if not service:
            return None

        return self._to_catalog_dto(service)

    # ============================================================
    # LIST SERVICES
    # ============================================================

    def list_services(
        self,
        session: Session,
        org_id: int
    ) -> List[FullServiceResponse]:

        query = (
            select(Service)
            .where(Service.organizationID == org_id, Service.isActive == True)
            .options(
                selectinload(Service.children)
                .selectinload(Category.children),
                selectinload(Service.children)
                .selectinload(Category.parent)
            )
        )

        services = session.exec(query).all()

        return [
            self._to_catalog_dto(service)
            for service in services
        ]

    # ============================================================
    # CATÁLOGO
    # ============================================================

    def get_services_catalog_by_organization(
        self,
        session: Session,
        organization_id: int
    ) -> List[FullServiceResponse]:

        query = (
            select(Service)
            .where(Service.organizationID == organization_id, Service.isActive == True)
            .options(
                selectinload(Service.children)
                .selectinload(Category.children),
                selectinload(Service.children)
                .selectinload(Category.parent)
            )
        )

        services = session.exec(query).all()

        return [
            self._to_catalog_dto(service)
            for service in services
        ]

    # ============================================================
    # UPDATE
    # ============================================================

    def update_service(
        self,
        session: Session,
        service_id: int,
        data: ServiceUpdate
    ) -> Optional[Service]:

        service = session.get(Service, service_id)

        if not service:
            return None

        try:
            if data.name is not None:
                service.name = data.name

            if data.description is not None:
                service.description = data.description

            if data.icon is not None:
                service.icon = data.icon

            if data.color is not None:
                service.color = data.color

            session.add(service)
            session.commit()
            session.refresh(service)

            return service

        except Exception as e:
            session.rollback()
            raise Exception(f"Failed to update service: {e}")

    # ============================================================
    # DELETE
    # ============================================================

    def delete_service(
        self,
        session: Session,
        service_id: int
    ) -> bool:

        service = session.get(Service, service_id)

        if not service or not service.isActive:
            return False

        try:
            now = datetime.now(timezone.utc)

            service.isActive = False
            service.deletedAt = now
            session.add(service)

            categories = session.exec(
                select(Category).where(
                    Category.serviceID == service_id,
                    Category.isActive == True,
                )
            ).all()

            for category in categories:
                category.isActive = False
                category.deletedAt = now
                session.add(category)

            session.commit()
            return True

        except Exception as e:
            session.rollback()
            raise Exception(f"Failed to delete service: {e}")