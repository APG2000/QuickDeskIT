import asyncio
import logging

from datetime import datetime, timedelta, timezone
from typing import Optional
from src.services.userNotificationsSettingsServices import UserNotificationsSettingsServices
from sqlmodel import UUID, Session, select

from src.Enums.TicketChangesEnum import TicketChangesEnum
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.models.Ticket import TicketAssignment, TicketBase, TicketHistory, TicketRating, TicketRead, TicketCreate, TicketUpdate
from src.models.Ticket import TicketAssignmentCreate, TicketAssignmentRead, TicketAssignmentUpdate
from src.models.Ticket import TicketHistoryCreate, TicketHistoryRead
from src.models.Ticket import TicketRatingCreate, TicketRatingRead
from src.models.Category import Category
from src.models.Services import Service
from typing import List
from src.services.userService import UserService
from src.services.categoryService import CategoryService
from src.Enums.RoleEnum import RoleEnum

from src.integrations.rabbitmq.publisher import EventPublisher
from src.integrations.events.ticket import ticket_event
from src.services.userService import UserService

logger = logging.getLogger(__name__)


event_publisher = EventPublisher()
user_service = UserService()
user_notifications_settings_service = UserNotificationsSettingsServices()

class TicketBaseService:
    
    def build_ticket_event(
        self,
        *,
        session: Session,
        ticket: TicketBase,
        actor_id: UUID,
        change_type: TicketChangesEnum,
        metadata: Optional[dict] = None,
    ):
        user = user_service.get_user_from_keycloak(str(actor_id))

        category = CategoryService().get_category(
            session=session,
            category_id=ticket.categoryID,
        )

        return ticket_event(
            ticket_id=ticket.id,
            organization_id=ticket.organizationID,
            actor_id=str(actor_id),
            actor_name=f"{user.firstName} {user.lastName}" if user else "",
            actor_email=user.email if user else "",
            actor_role=user.role.name if user and user.role else "",
            change_type=change_type,
            status=ticket.ticketStatus,
            category_id=ticket.categoryID,
            category_name=ticket.categoryName,
            category_description=category.description if category else None,
            metadata=metadata,
        )
    
    async def create_ticket(self, *, session: Session, data: TicketCreate) -> TicketRead:
        try:
            service = session.get(Service, data.serviceID)
            if not service or not service.isActive:
                logger.warning("ticket.create_invalid_service service_id=%s", data.serviceID)
                return None

            category = session.get(Category, data.categoryID)
            if not category or not category.isActive:
                logger.warning("ticket.create_invalid_category category_id=%s", data.categoryID)
                return None

            if category.serviceID != data.serviceID:
                logger.warning(
                    "ticket.create_service_category_mismatch service_id=%s category_id=%s",
                    data.serviceID,
                    data.categoryID,
                )
                return None

            ticket_priority = (
                category.defaultTicketPriority
                if category and category.defaultTicketPriority is not None
                else data.ticketPriority
            )

            new_ticket = TicketBase(
                organizationID=data.organizationID,
                serviceID=data.serviceID,
                categoryID=data.categoryID,
                description=data.description,
                userID=data.userID,
                formID=data.formID,
                formSubmissionID=data.formSubmissionID,
                serviceName=data.serviceName,
                categoryName=data.categoryName,
                creatorName=data.creatorName,
                assignedWorkerName=data.assignedWorkerName,
                ticketPriority=ticket_priority,
                assignedTo=data.assignedTo)
            
            session.add(new_ticket)
            session.flush()
            
            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId = new_ticket.id,
                    changedBy =data.userID,
                    changeType =TicketChangesEnum.TICKET_CREATED,
                    changedByName = data.creatorName

                ),
                commit=False
            )
            session.commit()
            session.refresh(new_ticket)
            
            event = self.build_ticket_event(
                session=session,
                ticket=new_ticket,
                actor_id=data.userID,
                change_type=TicketChangesEnum.TICKET_CREATED,
                metadata={
                    "created_at": new_ticket.createdAt,
                },
            )

            asyncio.create_task(event_publisher.publish(event))
            
            return TicketRead.model_validate(new_ticket)
        except Exception as e:
            logger.exception("ticket.create_error")
            session.rollback()
            return None
        
    def get_ticket_by_id(self, *, session: Session, ticket_id: int, user_id: UUID, user_roles: list[str]) -> TicketRead | None:
      
        if RoleEnum.ORG_ADMIN in user_roles:
            ticket = session.exec(
                select(TicketBase).where(TicketBase.id == ticket_id)
            ).one_or_none()
        elif RoleEnum.ORG_WORKER in user_roles:
             ticket = session.exec(
                select(TicketBase).where(
                    TicketBase.id == ticket_id,
                    TicketBase.assignedTo == user_id
                )
            ).one_or_none()
        else:
            ticket = session.exec(
                select(TicketBase).where(
                    TicketBase.id == ticket_id,
                    TicketBase.userID == user_id,
                )
            ).one_or_none()

        if not ticket:
            return None

        return TicketRead.model_validate(ticket)
    
    def get_ticket_model_by_id(self, *, session: Session, ticket_id: int) -> Optional[TicketBase]:
        ticket = session.get(TicketBase, ticket_id)
        if not ticket:
            logger.warning("ticket.not_found ticket_id=%s", ticket_id)
        return ticket

    def create_ticket_rating(self, *, session: Session, ticket_id: int, data: TicketRatingCreate, user_id: UUID) -> TicketRatingRead | None:
        try:
            ticket_model = self.get_ticket_model_by_id(session=session, ticket_id=ticket_id)
            if not ticket_model:
                return None

            if ticket_model.ticketStatus != TicketStatusEnum.CLOSED:
                logger.warning("ticket.rating_not_allowed ticket_id=%s status=%s", ticket_id, ticket_model.ticketStatus)
                return None

            if str(ticket_model.userID) != str(user_id):
                logger.warning("ticket.rating_unauthorized ticket_id=%s user_id=%s", ticket_id, user_id)
                return None

            existing_rating = session.get(TicketRating, ticket_id)
            if existing_rating:
                logger.warning("ticket.rating_already_exists ticket_id=%s", ticket_id)
                return None

            new_rating = TicketRating(
                ticketId=ticket_id,
                rating=data.rating,
                description=data.description,
            )
            session.add(new_rating)
            session.commit()
            session.refresh(new_rating)
            # Fetch the full data with joins
            return self.get_ticket_rating(session=session, ticket_id=ticket_id)
        except Exception as e:
            logger.exception("ticket.create_rating_error ticket_id=%s", ticket_id)
            session.rollback()
            return None

    def get_ticket_rating(self, *, session: Session, ticket_id: int) -> TicketRatingRead | None:
        from src.models.Services import Service
        from src.models.Category import Category
        
        rating_query = (
            select(
                TicketRating.ticketId,
                TicketRating.rating,
                TicketRating.description,
                TicketRating.createdAt,
                Service.name.label("serviceName"),
                Category.name.label("categoryName"),
                TicketBase.createdAt.label("ticketCreatedAt"),
                TicketBase.updatedAt.label("ticketResolvedAt"),
                TicketBase.creatorName,
                TicketBase.assignedWorkerName
            )
            .select_from(TicketRating)
            .join(TicketBase, TicketRating.ticketId == TicketBase.id)
            .join(Service, TicketBase.serviceID == Service.id)
            .join(Category, TicketBase.categoryID == Category.id)
            .where(TicketRating.ticketId == ticket_id)
        )
        
        raw_rating = session.exec(rating_query).first()
        if not raw_rating:
            return None
        
        # Convert to dict
        rating_dict = {
            "ticketId": raw_rating.ticketId,
            "rating": raw_rating.rating,
            "description": raw_rating.description,
            "createdAt": raw_rating.createdAt,
            "category": raw_rating.categoryName or "Unknown",
            "serviceName": raw_rating.serviceName or "Unknown",
            "creatorName": raw_rating.creatorName or "Creator",
            "technicianName": raw_rating.assignedWorkerName or "Technician",
            "ticketCreatedAt": raw_rating.ticketCreatedAt,
            "ticketResolvedAt": raw_rating.ticketResolvedAt
        }
        
        return TicketRatingRead.model_validate(rating_dict)
    

        
    def get_all_tickets(self, *, session: Session,org_id:int) -> List[TicketRead]:
        tickets = session.exec(select(TicketBase).where(TicketBase.organizationID == org_id)).all()
        return [TicketRead.model_validate(ticket) for ticket in tickets]
    
    def get_all_tickets_by_user(self, *, session: Session, user_id: UUID) -> List[TicketRead]:
        tickets = session.exec(select(TicketBase).where(TicketBase.userID == user_id)).all()
        return [TicketRead.model_validate(ticket) for ticket in tickets]
    
    def get_all_tickets_by_status(self, *, session: Session, status: TicketStatusEnum, org_id: int) -> List[TicketRead]:
        tickets = session.exec(select(TicketBase).where(TicketBase.ticketStatus == status).where(TicketBase.organizationID == org_id)).all()
        return [TicketRead.model_validate(ticket) for ticket in tickets]
    
    def get_all_tickets_by_worker(self, *, session: Session, worker_id: UUID) -> List[TicketRead]:
        tickets = session.exec(select(TicketBase).where(TicketBase.assignedTo == worker_id)).all()
        return [TicketRead.model_validate(ticket) for ticket in tickets]

    def get_worker_rating_summary(self, *, session: Session, worker_id: UUID) -> dict:
        tickets = self.get_all_tickets_by_worker(session=session, worker_id=worker_id)

        if not tickets:
            return {"worker_id": str(worker_id), "average_rating": None, "total_ratings": 0}

        ratings = [
            session.get(TicketRating, t.id)
            for t in tickets
        ]
        ratings = [r for r in ratings if r is not None]

        if not ratings:
            return {"worker_id": str(worker_id), "average_rating": None, "total_ratings": 0}

        average = sum(r.rating for r in ratings) / len(ratings)

        return {
            "worker_id": str(worker_id),
            "average_rating": round(average, 2),
            "total_ratings": len(ratings),
        }

    def get_organization_rating_overview(self, *, session: Session, org_id: int) -> dict:
        # Join with TicketBase, Service, and Category
        from src.models.Services import Service
        from src.models.Category import Category
        
        ratings_query = (
            select(
                TicketRating.ticketId,
                TicketRating.rating,
                TicketRating.description,
                TicketRating.createdAt,
                Service.name.label("serviceName"),
                Category.name.label("categoryName"),
                TicketBase.createdAt.label("ticketCreatedAt"),
                TicketBase.updatedAt.label("ticketResolvedAt"),
                TicketBase.creatorName,
                TicketBase.assignedWorkerName
            )
            .select_from(TicketRating)
            .join(TicketBase, TicketRating.ticketId == TicketBase.id)
            .join(Service, TicketBase.serviceID == Service.id)
            .join(Category, TicketBase.categoryID == Category.id)
            .where(TicketBase.organizationID == org_id)
            .order_by(TicketRating.createdAt.desc())
        )
        
        raw_ratings = session.exec(ratings_query).all()
        
        # Convert to dicts
        ratings = []
        for r in raw_ratings:
            ratings.append({
                "ticketId": r.ticketId,
                "rating": r.rating,
                "description": r.description,
                "createdAt": r.createdAt,
                "category": r.categoryName or "Unknown",  # Use categoryName
                "serviceName": r.serviceName or "Unknown",
                "creatorName": r.creatorName or "Creator",
                "technicianName": r.assignedWorkerName or "Technician",
                "ticketCreatedAt": r.ticketCreatedAt,
                "ticketResolvedAt": r.ticketResolvedAt
            })

        if not ratings:
            return {
                "organization_id": org_id,
                "average_rating": None,
                "total_ratings": 0,
                "ratings_by_star": [
                    {"stars": i, "count": 0} for i in range(1, 6)
                ],
                "this_month_average": None,
                "this_month_total": 0,
                "last_week_average": None,
                "last_week_total": 0,
                "ratings": [],
            }

        total_ratings = len(ratings)
        total_score = sum(r["rating"] for r in ratings)
        now = datetime.now(timezone.utc)
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        last_week_start = now - timedelta(days=7)

        ratings_by_star = [{"stars": i, "count": 0} for i in range(1, 6)]
        this_month_ratings = []
        last_week_ratings = []

        def as_utc(dt: datetime) -> datetime:
            return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)

        for rating in ratings:
            ratings_by_star[rating["rating"] - 1]["count"] += 1
            if as_utc(rating["createdAt"]) >= month_start:
                this_month_ratings.append(rating)
            if as_utc(rating["createdAt"]) >= last_week_start:
                last_week_ratings.append(rating)

        def compute_average(items: list[dict]) -> Optional[float]:
            if not items:
                return None
            return round(sum(item["rating"] for item in items) / len(items), 2)

        return {
            "organization_id": org_id,
            "average_rating": round(total_score / total_ratings, 2),
            "total_ratings": total_ratings,
            "ratings_by_star": ratings_by_star,
            "this_month_average": compute_average(this_month_ratings),
            "this_month_total": len(this_month_ratings),
            "last_week_average": compute_average(last_week_ratings),
            "last_week_total": len(last_week_ratings),
            "ratings": ratings,
        }
       
        
    async def update_ticket_status(self, *, session: Session, ticket_id: int, new_status: TicketStatusEnum, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket_model = session.get(TicketBase, ticket_id)
            if not ticket_model:
                return None
            
            if ticket_model.ticketStatus == new_status:
                logger.warning("ticket.status_unchanged ticket_id=%s status=%s", ticket_id, new_status.value)
                return TicketRead.model_validate(ticket_model)
        
            old_status = ticket_model.ticketStatus
            ticket_model.ticketStatus = new_status
            ticket_model.updatedAt = datetime.now(timezone.utc)
            
            #getting the username from keycloak
            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None




            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.STATUS_CHANGED,
                    oldValue=old_status,
                    newValue=new_status,
                    changedByName = changer_name
                ),
                commit=False
            )

            session.commit()
            session.refresh(ticket_model)
            
            
            event = self.build_ticket_event(
                session=session,
                ticket=ticket_model,
                actor_id=changed_by,
                change_type=TicketChangesEnum.STATUS_CHANGED,
                metadata={
                    "old_status": old_status,
                    "new_status": new_status,
                },
            )

            asyncio.create_task(event_publisher.publish(event))



            return ticket_model

        except Exception as e:
            logger.exception("ticket.update_status_error ticket_id=%s", ticket_id)
            session.rollback()
            return None

    async def update_ticket_priority(self, *, session: Session, ticket_id: int, new_priority: TicketPriorityEnum, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket_model = session.get(TicketBase, ticket_id)
            if not ticket_model:
                return None

            if ticket_model.ticketStatus == TicketStatusEnum.CLOSED:
                logger.warning("ticket.priority_update_rejected_closed ticket_id=%s", ticket_id)
                return None

            if ticket_model.ticketPriority == new_priority:
                logger.warning("ticket.priority_unchanged ticket_id=%s priority=%s", ticket_id, new_priority)
                return TicketRead.model_validate(ticket_model)
            
            old_priority = ticket_model.ticketPriority

            ticket_model.ticketPriority = new_priority
            ticket_model.updatedAt = datetime.now(timezone.utc)

            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))   
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None
            session.add(ticket_model)

            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.PRIORITY_CHANGED,
                    oldValue=old_priority,
                    newValue=new_priority,
                    changedAt=datetime.now(timezone.utc),
                    changedByName=changer_name
                ),
                commit=False
            )

            session.commit()
            session.refresh(ticket_model)
            user = user_service.get_user_from_keycloak(str(ticket_model.userID))
            user_email = user.email if user else None
            user_name = user.firstName + " " + user.lastName if user else None
            event = self.build_ticket_event(
                session=session,
                ticket=ticket_model,
                actor_id=changed_by,
                change_type=TicketChangesEnum.PRIORITY_CHANGED,
                metadata={
                    "old_priority": old_priority,
                    "new_priority": new_priority,
                    "changed_at" : ticket_model.updatedAt,
                    "user_email": user_email,
                    "user_name": user_name
                },
            )

            asyncio.create_task(event_publisher.publish(event))
            return TicketRead.model_validate(ticket_model)

        except Exception as e:
            logger.exception("ticket.update_priority_error ticket_id=%s", ticket_id)
            session.rollback()
            return None

    def update_ticket_description(self, *, session: Session, ticket_id: int, new_description: str, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket = self.get_ticket_by_id(session=session, ticket_id=ticket_id)
            if not ticket:
                logger.warning("ticket.not_found ticket_id=%s", ticket_id)
                return None

            ticket_model = session.get(TicketBase, ticket_id)
            
            if ticket_model.description == new_description:
                logger.warning("ticket.description_unchanged ticket_id=%s", ticket_id)
                return TicketRead.model_validate(ticket_model)
            
            old_description = ticket.description

            ticket_model.description = new_description
            ticket_model.updatedAt = datetime.now(timezone.utc)
            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))   
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None
            session.add(ticket_model)

            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.DESCRIPTION_UPDATED,
                    oldValue=old_description,
                    newValue=new_description,
                    changedAt=datetime.now(timezone.utc),
                    changedByName=changer_name
                ),
                commit=False
            )

            session.commit()
            session.refresh(ticket_model)
            
            
            return TicketRead.model_validate(ticket_model)

        except Exception as e:
            logger.exception("ticket.update_description_error ticket_id=%s", ticket_id)
            session.rollback()
            return None

    def resolve_ticket(self, *, session: Session, ticket_id: int, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket_model = self.get_ticket_model_by_id(session=session, ticket_id=ticket_id)
            if not ticket_model:
                return None
            if ticket_model.ticketStatus == TicketStatusEnum.RESOLVED:
                logger.warning("ticket.already_resolved ticket_id=%s", ticket_id)
                return TicketRead.model_validate(ticket_model)

            old_status = ticket_model.ticketStatus

            ticket_model.ticketStatus = TicketStatusEnum.RESOLVED
            ticket_model.updatedAt = datetime.now(timezone.utc)
            
            
            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None


            
            
            
            
            session.add(ticket_model)

            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.TICKET_RESOLVED,
                    oldValue=old_status,
                    newValue=TicketStatusEnum.RESOLVED,
                    changedByName = changer_name
                ),
                commit=False
            )

            session.commit()
            session.refresh(ticket_model)
            return TicketRead.model_validate(ticket_model)

        except Exception as e:
            logger.exception("ticket.resolve_error ticket_id=%s", ticket_id)
            session.rollback()
            return None

    
    def get_assignee_by_ticket_id(self, *, session: Session, ticket_id: int) -> Optional[UUID]:
        ticket = session.exec(select(TicketBase).where(TicketBase.id == ticket_id)).one_or_none()
        if ticket:
            return ticket.assignedTo
        return None
    
    async def reopen_ticket(self, *, session: Session, ticket_id: int, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket_model = self.get_ticket_model_by_id(session=session, ticket_id=ticket_id)
            if not ticket_model:
                return None
            if ticket_model.ticketStatus != TicketStatusEnum.CLOSED:
                logger.warning("ticket.already_open ticket_id=%s", ticket_id)
                return TicketRead.model_validate(ticket_model)

            old_status = ticket_model.ticketStatus

            ticket_model.ticketStatus = TicketStatusEnum.REOPENED
            ticket_model.isActive = True
            ticket_model.closedAt = None
            ticket_model.updatedAt = datetime.now(timezone.utc)
            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None



            session.add(ticket_model)

            # Apagar o rating se existir
            existing_rating = session.get(TicketRating, ticket_id)
            if existing_rating:
                session.delete(existing_rating)
                logger.info("ticket.rating_cleared_on_reopen ticket_id=%s", ticket_id)

            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.TICKET_REOPENED,
                    oldValue=old_status,
                    newValue=TicketStatusEnum.REOPENED,
                    changedByName = changer_name
                ),
                commit=False
            )
           
            session.commit()
            session.refresh(ticket_model)
            
            user = user_service.get_user_from_keycloak(str(ticket_model.userID))
            user_name = user.firstName + " " + user.lastName if user else None
            user_email = user.email if user else None
            event = self.build_ticket_event(
                session=session,
                ticket=ticket_model,
                actor_id=changed_by,
                change_type=TicketChangesEnum.TICKET_REOPENED,
                metadata={
                    "old_status": old_status,
                    "new_status": TicketStatusEnum.REOPENED,
                    "reopened_at": ticket_model.updatedAt,
                    "user_email": user_email,
                    "user_name": user_name,
                },
            )
            asyncio.create_task(event_publisher.publish(event))
            
            return TicketRead.model_validate(ticket_model)

        except Exception as e:
            logger.exception("ticket.reopen_error ticket_id=%s", ticket_id)
            session.rollback()
            return None
    
    async def close_ticket(self, *, session: Session, ticket_id: int, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket_model = self.get_ticket_model_by_id(session=session, ticket_id=ticket_id)
            if not ticket_model:
                return None

            old_status = ticket_model.ticketStatus
            
            if old_status == TicketStatusEnum.CLOSED:
                logger.warning("ticket.already_closed ticket_id=%s", ticket_id)
                return TicketRead.model_validate(ticket_model)

            ticket_model.ticketStatus = TicketStatusEnum.CLOSED
            ticket_model.closedAt = datetime.now(timezone.utc)
            ticket_model.isActive = False
            ticket_model.updatedAt = datetime.now(timezone.utc)

            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None


            session.add(ticket_model)

            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.TICKET_CLOSED,
                    oldValue=str(old_status),
                    newValue=TicketStatusEnum.CLOSED,
                    changedByName = changer_name
                ),
                commit=False
            )

            session.commit()
            session.refresh(ticket_model)
            
            user = user_service.get_user_from_keycloak(str(ticket_model.userID))   
            user_email = user.email if user else None
            user_name = user.firstName + " " + user.lastName if user else None
            
            event = self.build_ticket_event(
                session=session,
                ticket=ticket_model,
                actor_id=changed_by,
                change_type=TicketChangesEnum.TICKET_CLOSED,
                metadata={
                    "old_status": old_status,
                    "new_status": TicketStatusEnum.CLOSED,
                    "user_email": user_email,
                    "user_name": user_name,
                    "closed_at": ticket_model.closedAt,
                    "resolution_time": (ticket_model.closedAt - ticket_model.createdAt).total_seconds() if ticket_model.closedAt and ticket_model.createdAt else None
                },
            )

            asyncio.create_task(event_publisher.publish(event))

            
            return TicketRead.model_validate(ticket_model)

        except Exception as e:
            logger.exception("ticket.close_error ticket_id=%s", ticket_id)
            session.rollback()
            return None
        
    def update_ticket_category(self, *, session: Session, ticket_id: int, new_category: int, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket = self.get_ticket_model_by_id(session=session, ticket_id=ticket_id)
            if not ticket:
                return None

            category = session.get(Category, new_category)
            if not category or not category.isActive:
                logger.warning("ticket.update_category_invalid category_id=%s", new_category)
                return None

            if category.serviceID != ticket.serviceID:
                logger.warning(
                    "ticket.update_category_service_mismatch ticket_id=%s ticket_service_id=%s category_service_id=%s",
                    ticket_id,
                    ticket.serviceID,
                    category.serviceID,
                )
                return None

            old_category = ticket.categoryID
            
            if old_category == new_category:
                logger.warning("ticket.category_unchanged ticket_id=%s category=%s", ticket_id, new_category)
                return TicketRead.model_validate(ticket)
            ticket.categoryID = new_category
            ticket.updatedAt = datetime.now(timezone.utc)

            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None
            session.add(ticket)

            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.CATEGORY_CHANGED,
                    oldValue=str(old_category),
                    newValue=str(new_category),
                    changedByName = changer_name
                ),
                commit=False
            )

            session.commit()
            session.refresh(ticket)
            return TicketRead.model_validate(ticket)

        except Exception as e:
            logger.exception("ticket.update_category_error ticket_id=%s", ticket_id)
            session.rollback()
            return None
        
    def update_ticket_service(self, *, session: Session, ticket_id: int, new_service_id: int, changed_by: UUID) -> Optional[TicketRead]:
        try:
            ticket = self.get_ticket_model_by_id(session=session, ticket_id=ticket_id)
            if not ticket:
                return None

            service = session.get(Service, new_service_id)
            if not service or not service.isActive:
                logger.warning("ticket.update_service_invalid service_id=%s", new_service_id)
                return None

            old_service = ticket.serviceID
            
            if old_service == new_service_id:
                logger.warning("ticket.service_unchanged ticket_id=%s service_id=%s", ticket_id, new_service_id)
                return TicketRead.model_validate(ticket)
            ticket.serviceID = new_service_id
            ticket.updatedAt = datetime.now(timezone.utc)
            keycloak_user = user_service.get_user_from_keycloak(user_id= str(changed_by))
            changer_name = f"{keycloak_user.firstName} {keycloak_user.lastName}" if keycloak_user else None
            session.add(ticket)

            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=ticket_id,
                    changedBy=changed_by,
                    changeType=TicketChangesEnum.SERVICE_CHANGED,
                    oldValue=str(old_service),
                    newValue=str(new_service_id),
                    changedByName = changer_name
                ),
                commit=False
            )

            session.commit()
            session.refresh(ticket)
            return TicketRead.model_validate(ticket)

        except Exception as e:
            logger.exception("ticket.update_service_error ticket_id=%s", ticket_id)
            session.rollback()
            return None
    
    def get_tickets_by_asignee_id(self, *, session: Session, assignee_id: UUID) -> List[TicketRead]:
        try:
            tickets = session.exec(
                select(TicketBase).where(TicketBase.assignedTo == assignee_id)
            ).all()
            return [TicketRead.model_validate(ticket) for ticket in tickets]
        except Exception as e:
            logger.exception("ticket.list_by_assignee_error assignee_id=%s", assignee_id)
            return []

class TicketAssignmentService:
    
    async def assign_ticket(self, *, session: Session, data: TicketAssignmentCreate) -> TicketAssignmentRead:
        try:
            
            ticket_model = session.get(TicketBase, data.ticketId)
            if not ticket_model:
                logger.warning("ticket.not_found ticket_id=%s", data.ticketId)
                return None

            if ticket_model.ticketStatus == TicketStatusEnum.CLOSED:
                logger.warning("ticket.assign_rejected_closed ticket_id=%s", data.ticketId)
                return None
            
            if ticket_model.assignedTo == data.assignedTo:
                logger.warning("ticket.already_assigned ticket_id=%s assignee_id=%s", data.ticketId, data.assignedTo)
                current_assignment = session.exec(
                    select(TicketAssignment)
                    .where(TicketAssignment.ticketId == data.ticketId)
                    .where(TicketAssignment.assignedTo == data.assignedTo)
                    .where(TicketAssignment.unassignedAt == None)
                ).first()
                if current_assignment:
                    return TicketAssignmentRead.model_validate(current_assignment)
            
            old_assigned_worker_name = ticket_model.assignedWorkerName if ticket_model.assignedWorkerName else None
            previous_assignment = self.close_previous_assignment(session=session, ticket_id=data.ticketId)
            
            new_assignment = self.create_assignment(session=session, data=data)
            
            is_first_assignment = ticket_model.assignedTo is None
            
            if is_first_assignment:
                change_type = TicketChangesEnum.TICKET_ASSIGNED
                await self.update_ticket_status(
                    session=session,
                    ticket_id=data.ticketId,
                    new_status=TicketStatusEnum.IN_PROGRESS,
                    changed_by=data.assignedTo,
                    assignedWorkerName=data.assignedWorkerName,
                )
                
            else:
                change_type = TicketChangesEnum.ASSIGNEE_CHANGED
            
            self.update_ticket_assignee(session=session, ticket=ticket_model, new_assignee= data.assignedTo,new_assigned_worker_name=data.assignedWorkerName)
            
            keycloack_user = user_service.get_user_from_keycloak(user_id=str(data.assignedTo))
            newWorkerName = f"{keycloack_user.firstName} {keycloack_user.lastName}" if keycloack_user else None
            
            
            TicketHistoryService().log_ticket_change(
                session=session,
                data=TicketHistoryCreate(
                    ticketId=data.ticketId,
                    changedBy=data.assignedTo,
                    changeType=change_type,
                    oldValue=old_assigned_worker_name if previous_assignment else None,  # nome ✅
                    newValue=data.assignedWorkerName,                                     # nome ✅
                    changedAt=datetime.now(timezone.utc),
                    changedByName=data.adminName,
                    assignedWorkerName=newWorkerName,
                ),
                commit=False
            )
            
            session.commit()
            session.refresh(new_assignment)
            
            ticket_owner_user = user_service.get_user_from_keycloak(user_id=str(ticket_model.userID))
            user_email = ticket_owner_user.email if ticket_owner_user else None
            requester_name = ticket_owner_user.firstName + " " + ticket_owner_user.lastName if ticket_owner_user else None
            
            event = TicketBaseService().build_ticket_event(
                session=session,
                ticket=ticket_model,
                actor_id=data.assignedTo,
                change_type=change_type,
                metadata={
                    "old_assignee": str(previous_assignment.assignedTo) if previous_assignment else None,
                    "new_assignee": str(data.assignedTo),
                    "assigner_name": data.adminName,
                    "requester_name": requester_name,
                    "priority": ticket_model.ticketPriority,
                    "created_at": ticket_model.createdAt,
                    "first_assignment": is_first_assignment,
                    "requester_email": user_email,
                },
            )

            asyncio.create_task(event_publisher.publish(event))
            
            return TicketAssignmentRead.model_validate(new_assignment)
        except Exception as e:
            logger.exception("ticket.assign_error")
            session.rollback()
            return None
    
    def get_ticket_by_id(self, *, session: Session, ticket_id: int) -> TicketRead | None:
        ticket = session.exec(select(TicketBase).where(TicketBase.id == ticket_id)).one_or_none()
        if ticket:
            return TicketRead.model_validate(ticket)
        return None
    
    async def update_ticket_status(self, *, session: Session, ticket_id: int, new_status: TicketStatusEnum, changed_by: UUID, assignedWorkerName: Optional[str] = None) -> Optional[TicketRead]:
        ticket = session.get(TicketBase, ticket_id)
        if not ticket:
            return None
        ticket.ticketStatus = new_status
        ticket.updatedAt = datetime.now(timezone.utc)
        ticket.assignedWorkerName = assignedWorkerName
        session.add(ticket)
        session.flush()
        return TicketRead.model_validate(ticket)
    
    def close_previous_assignment(self, *, session: Session, ticket_id: int) -> None:
        previous = session.exec(
            select(TicketAssignment)
            .where(TicketAssignment.ticketId == ticket_id)
            .where(TicketAssignment.unassignedAt == None)
        ).first()
        if previous:
            previous.unassignedAt = datetime.now(timezone.utc)
            session.add(previous)
        return previous
    
    def create_assignment(self, *, session: Session, data: TicketAssignmentCreate) -> TicketAssignmentRead:
        new_assignment = TicketAssignment(
            ticketId=data.ticketId,
            assignedTo=data.assignedTo,
            assignedAt=data.assignedAt,
            assignedWorkerName=data.assignedWorkerName
        )
        session.add(new_assignment)
        session.flush()
        return new_assignment
    
    def update_ticket_assignee(self, *,  session: Session, ticket: TicketBase, new_assignee: UUID, new_assigned_worker_name: Optional[str] = None) -> None:
        ticket.assignedTo = new_assignee
        ticket.assignedWorkerName = new_assigned_worker_name
        ticket.updatedAt = datetime.now(timezone.utc)
        session.add(ticket)
        # session.commit()
        # session.flush()
    
    def get_assignment_by_id(self, *, session: Session, assignment_id: int) -> TicketAssignmentRead | None:
        assignment = session.exec(select(TicketAssignment).where(TicketAssignment.id == assignment_id)).one_or_none()
        if assignment:
            return TicketAssignmentRead.model_validate(assignment)
        return None
    
    def get_all_assignments_by_ticket_id(self, *, session: Session, ticket_id: int) -> List[TicketAssignmentRead]:
        assignments = session.exec(select(TicketAssignment).where(TicketAssignment.ticketId == ticket_id)).all()
        return [TicketAssignmentRead.model_validate(assignment) for assignment in assignments]
    
    def get_all_assignments_by_assignee_id(self, *, session: Session, assignee_id: UUID) -> List[TicketAssignmentRead]:
        assignments = session.exec(select(TicketAssignment).where(TicketAssignment.assignedTo == assignee_id)).all()
        return [TicketAssignmentRead.model_validate(assignment) for assignment in assignments]
    



class TicketHistoryService:
    def log_ticket_change(self, *, session: Session, data: TicketHistoryCreate, commit:bool = True) -> TicketHistoryRead:
        try:
            new_history = TicketHistory(
                ticketId=data.ticketId,
                changedBy=data.changedBy,
                changeType=data.changeType,
                oldValue=data.oldValue,
                newValue=data.newValue,
                changedAt=data.changedAt,
                changedByName=data.changedByName,
                assignedWorkerName=data.assignedWorkerName,
            )
            session.add(new_history)
            if commit:
                session.commit()
                session.refresh(new_history)
            else:
                session.flush()
            return TicketHistoryRead.model_validate(new_history)
        except Exception as e:
            logger.exception("ticket.log_history_error")
            session.rollback()
            return None
    
    def get_ticket_history_by_ticket_id(self, *, session: Session, ticket_id: int) -> List[TicketHistoryRead]:
        histories = session.exec(select(TicketHistory).where(TicketHistory.ticketId == ticket_id)).all()
        return [TicketHistoryRead.model_validate(history) for history in histories]
    
    def get_history_by_change_type( self, *, session: Session, ticket_id: int, change_type: TicketChangesEnum) -> List[TicketHistoryRead]:
        try:
            history_entries = session.exec(
                select(TicketHistory)
                .where(TicketHistory.ticketId == ticket_id)
                .where(TicketHistory.changeType == change_type)
            ).all()

            return [TicketHistoryRead.model_validate(h) for h in history_entries]
        except Exception as e:
            logger.exception("ticket.get_history_error ticket_id=%s change_type=%s", ticket_id, change_type)
            return []