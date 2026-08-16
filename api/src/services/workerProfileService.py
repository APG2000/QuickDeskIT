import logging
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from src.models.Category import Category
from sqlmodel import Session, func, select

from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.models.worker_specialization import (
    WorkerAvailabilityUpdate,
    WorkerProfile,
    WorkerProfileRead,
    WorkerProfileCreate,
    WorkerProfileUpdate,
    WorkerSpecialization,
    WorkerSpecializationCreate,
    WorkerSpecializationRead,
    WorkerWithSpecializations,
)

logger = logging.getLogger(__name__)

ACTIVE_STATUSES = [TicketStatusEnum.OPEN, TicketStatusEnum.IN_PROGRESS]


class WorkerProfileService:

    def create_profile(
        self, session: Session, data: WorkerProfileCreate
    ) -> WorkerProfile:
        existing = session.exec(
            select(WorkerProfile).where(WorkerProfile.workerID == data.workerID)
        ).first()
        if existing:
            return existing  # idempotent — safe to call multiple times

        profile = WorkerProfile(**data.model_dump())
        session.add(profile)
        session.commit()
        session.refresh(profile)
        logger.info("[worker-profile] created profile for worker=%s", data.workerID)
        return profile

    def get_profile_by_worker(
        self, session: Session, worker_id: UUID
    ) -> Optional[WorkerProfile]:
        return session.exec(
            select(WorkerProfile).where(WorkerProfile.workerID == worker_id)
        ).first()

    def get_profiles_by_org(
        self, session: Session, organization_id: int
    ) -> list[WorkerProfile]:
        return session.exec(
            select(WorkerProfile).where(
                WorkerProfile.organizationID == organization_id
            )
        ).all()

    def update_availability(
        self,
        session: Session,
        worker_id: UUID,
        data: WorkerAvailabilityUpdate,
    ) -> Optional[WorkerProfile]:
        profile = self.get_profile_by_worker(session, worker_id)
        if not profile:
            return None

        profile.available = data.available
        profile.unavailableUntil = data.unavailableUntil
        profile.updatedAt = datetime.now(timezone.utc)

        # If re-activating manually, clear the scheduled return date
        if data.available:
            profile.unavailableUntil = None

        session.add(profile)
        session.commit()
        session.refresh(profile)
        logger.info(
            "[worker-profile] availability updated for worker=%s → available=%s until=%s",
            worker_id, data.available, data.unavailableUntil,
        )
        return profile

    def update_profile(
        self,
        session: Session,
        worker_id: UUID,
        data: WorkerProfileUpdate,
    ) -> Optional[WorkerProfile]:
        profile = self.get_profile_by_worker(session, worker_id)
        if not profile:
            return None

        patch = data.model_dump(exclude_unset=True)
        for field, value in patch.items():
            setattr(profile, field, value)
        profile.updatedAt = datetime.now(timezone.utc)

        session.add(profile)
        session.commit()
        session.refresh(profile)
        return profile

    def delete_profile(self, session: Session, worker_id: UUID) -> bool:
        profile = self.get_profile_by_worker(session, worker_id)
        if not profile:
            return False
        # Also remove all specializations
        self._delete_all_specializations(session, worker_id)
        session.delete(profile)
        session.commit()
        return True

    def add_specialization(
        self, session: Session, data: WorkerSpecializationCreate
    ) -> WorkerSpecialization:
        profile = self.get_profile_by_worker(session, data.workerID)
        if not profile:
            raise ValueError(
                f"Worker {data.workerID} has no profile. Create a profile first."
            )

        category = session.get(Category, data.categoryID)
        if not category:
            raise ValueError(f"Category {data.categoryID} not found.")

        existing = session.exec(
            select(WorkerSpecialization).where(
                WorkerSpecialization.workerID == data.workerID,
                WorkerSpecialization.categoryID == data.categoryID,
            )
        ).first()
        if existing:
            return existing

        spec = WorkerSpecialization(
            workerID=data.workerID,
            categoryID=data.categoryID,
        )
        session.add(spec)
        session.commit()
        session.refresh(spec)
        logger.info(
            "[worker-spec] added category=%s for worker=%s",
            data.categoryID,
            data.workerID,
        )
        return spec

    def remove_specialization(
        self, session: Session, specialization_id: int
    ) -> bool:
        spec = session.get(WorkerSpecialization, specialization_id)
        if not spec:
            return False
        session.delete(spec)
        session.commit()
        return True

    def remove_specialization_by_worker_and_category(
        self, session: Session, worker_id: UUID, category_id: int
    ) -> bool:
        spec = session.exec(
            select(WorkerSpecialization).where(
                WorkerSpecialization.workerID == worker_id,
                WorkerSpecialization.categoryID == category_id,
            )
        ).first()
        if not spec:
            return False
        session.delete(spec)
        session.commit()
        return True

    def get_specializations_by_worker(
        self, session: Session, worker_id: UUID
    ) -> list[WorkerSpecialization]:
        return session.exec(
            select(WorkerSpecialization).where(
                WorkerSpecialization.workerID == worker_id
            )
        ).all()

    def get_specializations_by_category(
        self, session: Session, category_id: int
    ) -> list[WorkerSpecialization]:
        return session.exec(
            select(WorkerSpecialization).where(
                WorkerSpecialization.categoryID == category_id
            )
        ).all()

    def set_worker_specializations(
        self,
        session: Session,
        worker_id: UUID,
        category_ids: list[int],
    ) -> list[WorkerSpecialization]:
        profile = self.get_profile_by_worker(session, worker_id)
        if not profile:
            raise ValueError("Worker profile not found.")

        unique_category_ids = list(dict.fromkeys(category_ids))

        categories = session.exec(
            select(Category).where(Category.id.in_(unique_category_ids))
        ).all()

        found_ids = {c.id for c in categories}
        missing_ids = [cid for cid in unique_category_ids if cid not in found_ids]
        if missing_ids:
            raise ValueError(f"Categories not found: {missing_ids}")

        self._delete_all_specializations(session, worker_id)

        result = []
        for cat_id in unique_category_ids:
            spec = WorkerSpecialization(
                workerID=worker_id,
                categoryID=cat_id,
            )
            session.add(spec)
            result.append(spec)

        session.commit()
        for s in result:
            session.refresh(s)

        logger.info(
            "[worker-spec] replaced specializations for worker=%s: %s categories",
            worker_id,
            len(unique_category_ids),
        )
        return result

    def get_worker_with_specializations(
        self, session: Session, worker_id: UUID
    ) -> Optional[WorkerWithSpecializations]:
        profile = self.get_profile_by_worker(session, worker_id)
        if not profile:
            return None

        specs = self.get_specialization_reads_by_worker(session, worker_id)
        workload = self._get_workload(session, worker_id)

        return WorkerWithSpecializations(
            profile=WorkerProfileRead.model_validate(profile),
            specializations=specs,
            currentWorkload=workload,
        )

    def get_all_workers_with_specializations(
        self, session: Session, organization_id: int
    ) -> list[WorkerWithSpecializations]:
        profiles = self.get_profiles_by_org(session, organization_id)
        result = []

        for profile in profiles:
            specs = self.get_specialization_reads_by_worker(session, profile.workerID)
            workload = self._get_workload(session, profile.workerID)

            result.append(
                WorkerWithSpecializations(
                    profile=WorkerProfileRead.model_validate(profile),
                    specializations=specs,
                    currentWorkload=workload,
                )
            )

        return result


    def to_specialization_read(
        self,
        session: Session,
        spec: WorkerSpecialization,
    ) -> WorkerSpecializationRead:
        category = session.get(Category, spec.categoryID)
        if not category:
            raise ValueError(f"Category {spec.categoryID} not found.")

        return WorkerSpecializationRead(
            id=spec.id,
            workerID=spec.workerID,
            categoryID=spec.categoryID,
            categoryName=category.name,
            createdAt=spec.createdAt,
        )

    def get_specialization_reads_by_worker(
        self,
        session: Session,
        worker_id: UUID,
    ) -> list[WorkerSpecializationRead]:
        specs = self.get_specializations_by_worker(session, worker_id)
        return [self.to_specialization_read(session, s) for s in specs]

    def get_specialization_reads_by_category(
        self,
        session: Session,
        category_id: int,
    ) -> list[WorkerSpecializationRead]:
        specs = self.get_specializations_by_category(session, category_id)
        return [self.to_specialization_read(session, s) for s in specs]


    def _delete_all_specializations(self, session: Session, worker_id: UUID) -> None:
        specs = self.get_specializations_by_worker(session, worker_id)
        for s in specs:
            session.delete(s)
        session.flush()

    def _get_workload(self, session: Session, worker_id: UUID) -> int:
        from src.models.Ticket import TicketBase
        result = session.exec(
            select(func.count(TicketBase.id)).where(
                TicketBase.assignedTo == worker_id,
                TicketBase.ticketStatus.in_(ACTIVE_STATUSES),
            )
        ).one()
        return result or 0