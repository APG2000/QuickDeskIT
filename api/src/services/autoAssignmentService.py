import logging
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from sqlalchemy import and_, or_
from sqlmodel import Session, func, select

from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.models.Category import Category
from src.models.Ticket import TicketBase
from src.models.worker_specialization import WorkerProfile, WorkerSpecialization

logger = logging.getLogger(__name__)

ACTIVE_STATUSES = [TicketStatusEnum.OPEN, TicketStatusEnum.IN_PROGRESS]
MAX_HIERARCHY_DEPTH = 3


class AutoAssignmentService:

    def find_best_worker(
        self,
        session: Session,
        category_id: int,
        organization_id: int = 1,
    ) -> Optional[tuple[UUID, str]]:

        available_pool = self.available_pool(session, organization_id)

        if not available_pool:
            logger.warning(
                "[auto-assign] org=%s has no available workers",
                organization_id,
            )
            return None

        candidates = self.find_specialists(
            session=session,
            category_id=category_id,
            available_pool=available_pool,
            organization_id=organization_id,
        )

        if not candidates:
            logger.info(
                "[auto-assign] No specialist for category=%s (org=%s). Falling back to full available pool.",
                category_id,
                organization_id,
            )
            candidates = available_pool

        if not candidates:
            logger.warning(
                "[auto-assign] No candidates available for category=%s (org=%s)",
                category_id,
                organization_id,
            )
            return None

        return self.get_least_loaded(session, candidates)

    def available_pool(
        self,
        session: Session,
        organization_id: int = 1,
    ) -> list[tuple[UUID, str]]:

        now = datetime.now(timezone.utc)

        workers = session.exec(
            select(WorkerProfile).where(
                WorkerProfile.organizationID == organization_id,
                or_(
                    WorkerProfile.available == True,
                    and_(
                        WorkerProfile.unavailableUntil != None,
                        WorkerProfile.unavailableUntil < now,
                    ),
                ),
            )
        ).all()

        result: list[tuple[UUID, str]] = []

        for worker in workers:
         
            if not worker.available and worker.unavailableUntil and worker.unavailableUntil < now:
                worker.available = True
                worker.unavailableUntil = None
                worker.updatedAt = now
                session.add(worker)
                logger.info(
                    "[auto-assign] Auto-restored availability for worker=%s (unavailableUntil expired)",
                    worker.workerID,
                )

            if worker.maxWorkload is not None:
                workload = self.get_workload(session, worker.workerID)
                if workload >= worker.maxWorkload:
                    logger.debug(
                        "[auto-assign] worker=%s at cap (%s/%s), skipping",
                        worker.workerID,
                        workload,
                        worker.maxWorkload,
                    )
                    continue

            result.append((worker.workerID, worker.workerName))

        session.commit()

        return result

    def find_specialists(
        self,
        session: Session,
        category_id: int,
        available_pool: list[tuple[UUID, str]],
        depth: int = 0,
        organization_id: int = 1,
    ) -> list[tuple[UUID, str]]:

        if depth >= MAX_HIERARCHY_DEPTH:
            logger.debug(
                "[auto-assign] Max hierarchy depth reached for category=%s",
                category_id,
            )
            return []

        available_by_id = {worker_id: worker_name for worker_id, worker_name in available_pool}

        rows = session.exec(
            select(WorkerSpecialization).where(
                WorkerSpecialization.categoryID == category_id
            )
        ).all()

        specialists = [
            (row.workerID, available_by_id[row.workerID])
            for row in rows
            if row.workerID in available_by_id
        ]

        if specialists:
            logger.info(
                "[auto-assign] Found %s specialist(s) for category=%s (depth=%s)",
                len(specialists),
                category_id,
                depth,
            )
            return specialists

        category = session.get(Category, category_id)
        if category and category.parentID:
            logger.debug(
                "[auto-assign] No specialists for category=%s, trying parent=%s",
                category_id,
                category.parentID,
            )
            return self.find_specialists(
                session=session,
                category_id=category.parentID,
                available_pool=available_pool,
                depth=depth + 1,
                organization_id=organization_id,
            )

        return []

    def get_least_loaded(
        self,
        session: Session,
        candidates: list[tuple[UUID, str]],
    ) -> Optional[tuple[UUID, str]]:

        if not candidates:
            return None

        workloads: dict[UUID, tuple[int, str]] = {}

        for worker_id, worker_name in candidates:
            workloads[worker_id] = (
                self.get_workload(session, worker_id),
                worker_name,
            )

        ordered_ids = list(workloads.keys())

        best_id = min(
            ordered_ids,
            key=lambda wid: (workloads[wid][0], ordered_ids.index(wid)),
        )

        chosen_name = workloads[best_id][1]

        logger.info(
            "[auto-assign] Chose worker=%s (%s) with workload=%s",
            best_id,
            chosen_name,
            workloads[best_id][0],
        )

        return best_id, chosen_name

    def get_workload(self, session: Session, worker_id: UUID) -> int:
        result = session.exec(
            select(func.count(TicketBase.id)).where(
                TicketBase.assignedTo == worker_id,
                TicketBase.ticketStatus.in_(ACTIVE_STATUSES),
            )
        ).one()

        return result or 0