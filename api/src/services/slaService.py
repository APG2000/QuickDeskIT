import logging
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.models.Ticket import TicketBase
from src.models.sla import SLARule, SLARuleCreate, SLARuleRead, SLARuleUpdate

logger = logging.getLogger(__name__)


class SLAService:

    # -----------------------------------------------------------------------
    # CREATE
    # -----------------------------------------------------------------------

    def create_rule(
        self,
        *,
        session: Session,
        data: SLARuleCreate,
    ) -> SLARuleRead:
        """
        Cria uma regra SLA.

        Validações:
        - categoryID preenchido implica serviceID preenchido.
        - firstResponseHours e resolutionHours têm de ser positivos.
        - Não pode existir outra regra activa com a mesma combinação
          (organizationID, serviceID, categoryID, priority).

        Lança ValueError em caso de violação de negócio.
        Lança IntegrityError (relançado como ValueError) em caso de duplicado.
        """
        if data.categoryID is not None and data.serviceID is None:
            raise ValueError(
                "categoryID requires serviceID to be provided. "
                "A category-level SLA rule must be scoped to a service."
            )

        if data.firstResponseHours <= 0:
            raise ValueError("firstResponseHours must be greater than 0.")

        if data.resolutionHours <= 0:
            raise ValueError("resolutionHours must be greater than 0.")

        # Verificar duplicado explicitamente para uma mensagem de erro clara
        existing = self._find_exact_rule(
            session=session,
            org_id=data.organizationID,
            service_id=data.serviceID,
            category_id=data.categoryID,
            priority=data.priority,
        )
        if existing:
            raise ValueError(
                f"An SLA rule for priority '{data.priority}' already exists "
                f"at this level (org={data.organizationID}, "
                f"service={data.serviceID}, category={data.categoryID}). "
                "Deactivate or delete the existing rule before creating a new one."
            )

        rule = SLARule(
            organizationID=data.organizationID,
            serviceID=data.serviceID,
            categoryID=data.categoryID,
            priority=data.priority,
            firstResponseHours=data.firstResponseHours,
            resolutionHours=data.resolutionHours,
            isActive=True,
        )

        try:
            session.add(rule)
            session.commit()
            session.refresh(rule)
        except IntegrityError:
            session.rollback()
            raise ValueError(
                "Duplicate SLA rule — a rule with this combination of "
                "organization, service, category and priority already exists."
            )

        logger.info(
            "sla.rule_created rule_id=%s org=%s service=%s category=%s priority=%s",
            rule.id, rule.organizationID, rule.serviceID, rule.categoryID, rule.priority,
        )

        return SLARuleRead.model_validate(rule)

    # -----------------------------------------------------------------------
    # READ
    # -----------------------------------------------------------------------

    def get_rules_for_org(
        self,
        *,
        session: Session,
        org_id: int,
    ) -> list[SLARuleRead]:
        """
        Lista todas as regras de uma organização (activas e inactivas),
        ordenadas por: nível (org → serviço → categoria), depois prioridade.
        """
        rules = session.exec(
            select(SLARule)
            .where(SLARule.organizationID == org_id)
            .order_by(
                SLARule.serviceID.is_(None).desc(),   # org-level first
                SLARule.categoryID.is_(None).desc(),  # service-level second
                SLARule.priority,
            )
        ).all()

        return [SLARuleRead.model_validate(r) for r in rules]

    def get_rule_by_id(
        self,
        *,
        session: Session,
        rule_id: int,
        org_id: int,
    ) -> Optional[SLARuleRead]:
        """
        Devolve uma regra pelo ID, validando que pertence à organização.
        Devolve None se não existir ou não pertencer à organização.
        """
        rule = session.get(SLARule, rule_id)
        if not rule or rule.organizationID != org_id:
            return None
        return SLARuleRead.model_validate(rule)

    # -----------------------------------------------------------------------
    # UPDATE
    # -----------------------------------------------------------------------

    def update_rule(
        self,
        *,
        session: Session,
        rule_id: int,
        org_id: int,
        data: SLARuleUpdate,
    ) -> Optional[SLARuleRead]:
        """
        Actualiza priority, firstResponseHours, resolutionHours e/ou isActive.

        Se priority for alterada, valida que não existe outra regra activa
        com a mesma combinação (organizationID, serviceID, categoryID, priority).

        Devolve None se a regra não existir ou não pertencer à organização.
        Lança ValueError se os valores forem inválidos ou houver conflito de prioridade.
        """
        rule = session.get(SLARule, rule_id)
        if not rule or rule.organizationID != org_id:
            return None

        if data.priority is not None and data.priority != rule.priority:
            # Verificar se já existe regra activa com a nova priority para o mesmo scope
            conflict = self._find_exact_rule(
                session=session,
                org_id=org_id,
                service_id=rule.serviceID,
                category_id=rule.categoryID,
                priority=data.priority,
                active_only=True,
            )
            if conflict and conflict.id != rule_id:
                raise ValueError(
                    f"An active SLA rule for priority '{data.priority}' already exists "
                    f"at this scope. Deactivate it before changing this rule's priority."
                )
            rule.priority = data.priority

        if data.firstResponseHours is not None:
            if data.firstResponseHours <= 0:
                raise ValueError("firstResponseHours must be greater than 0.")
            rule.firstResponseHours = data.firstResponseHours

        if data.resolutionHours is not None:
            if data.resolutionHours <= 0:
                raise ValueError("resolutionHours must be greater than 0.")
            rule.resolutionHours = data.resolutionHours

        if data.isActive is not None:
            rule.isActive = data.isActive

        rule.updatedAt = datetime.now(timezone.utc)

        session.add(rule)
        session.commit()
        session.refresh(rule)

        logger.info(
            "sla.rule_updated rule_id=%s org=%s priority=%s",
            rule_id, org_id, rule.priority,
        )

        return SLARuleRead.model_validate(rule)

    def deactivate_rule(
        self,
        *,
        session: Session,
        rule_id: int,
        org_id: int,
    ) -> Optional[SLARuleRead]:
        """
        Marca a regra como inactiva (isActive=False).
        A regra permanece na base de dados para auditoria.
        Devolve None se não existir ou não pertencer à organização.
        """
        rule = session.get(SLARule, rule_id)
        if not rule or rule.organizationID != org_id:
            return None

        if not rule.isActive:
            # Já está inactiva — devolve sem alterar
            return SLARuleRead.model_validate(rule)

        rule.isActive = False
        rule.updatedAt = datetime.now(timezone.utc)

        session.add(rule)
        session.commit()
        session.refresh(rule)

        logger.info(
            "sla.rule_deactivated rule_id=%s org=%s",
            rule_id, org_id,
        )

        return SLARuleRead.model_validate(rule)

    # -----------------------------------------------------------------------
    # REACTIVATE
    # -----------------------------------------------------------------------

    def reactivate_rule(
        self,
        *,
        session: Session,
        rule_id: int,
        org_id: int,
    ) -> Optional[SLARuleRead]:
        """
        Reactiva uma regra inactiva (isActive=True).

        Antes de reactivar, verifica se já existe outra regra ACTIVA com a
        mesma combinação (organizationID, serviceID, categoryID, priority).
        Se existir, lança ValueError com mensagem clara — não é possível ter
        duas regras activas para o mesmo scope e prioridade.

        Devolve None se a regra não existir ou não pertencer à organização.
        """
        rule = session.get(SLARule, rule_id)
        if not rule or rule.organizationID != org_id:
            return None

        if rule.isActive:
            # Já está activa — devolve sem alterar
            return SLARuleRead.model_validate(rule)

        # Verificar conflito com regra activa existente
        conflict = self._find_exact_rule(
            session=session,
            org_id=org_id,
            service_id=rule.serviceID,
            category_id=rule.categoryID,
            priority=rule.priority,
            active_only=True,
        )
        if conflict:
            raise ValueError(
                f"An active SLA rule for priority '{rule.priority}' already exists "
                f"at this scope (rule ID {conflict.id}). "
                "Deactivate it before reactivating this rule."
            )

        rule.isActive = True
        rule.updatedAt = datetime.now(timezone.utc)

        session.add(rule)
        session.commit()
        session.refresh(rule)

        logger.info(
            "sla.rule_reactivated rule_id=%s org=%s",
            rule_id, org_id,
        )

        return SLARuleRead.model_validate(rule)

    # -----------------------------------------------------------------------
    # DELETE
    # -----------------------------------------------------------------------

    def delete_rule(
        self,
        *,
        session: Session,
        rule_id: int,
        org_id: int,
    ) -> bool:
        """
        Apaga fisicamente a regra.
        Devolve True se apagada, False se não existir ou não pertencer à organização.
        """
        rule = session.get(SLARule, rule_id)
        if not rule or rule.organizationID != org_id:
            return False

        session.delete(rule)
        session.commit()

        logger.info(
            "sla.rule_deleted rule_id=%s org=%s",
            rule_id, org_id,
        )

        return True

    # -----------------------------------------------------------------------
    # RESOLUÇÃO HIERÁRQUICA — usado pelo AnalyticsService (Etapa 2)
    # -----------------------------------------------------------------------

    def resolve_sla_for_ticket(
        self,
        *,
        session: Session,
        ticket: TicketBase,
    ) -> Optional[SLARule]:
        """
        Devolve a SLARule aplicável a um ticket, seguindo a hierarquia:
          1. org + service + category + priority  (mais específica)
          2. org + service + NULL      + priority
          3. org + NULL    + NULL      + priority  (fallback)
          4. None → ticket fora dos cálculos de SLA

        Apenas regras com isActive=True são consideradas.
        """
        org_id = ticket.organizationID
        service_id = ticket.serviceID
        category_id = ticket.categoryID
        priority = ticket.ticketPriority

        # Nível 1 — categoria
        rule = self._find_exact_rule(
            session=session,
            org_id=org_id,
            service_id=service_id,
            category_id=category_id,
            priority=priority,
            active_only=True,
        )
        if rule:
            return rule

        # Nível 2 — serviço
        rule = self._find_exact_rule(
            session=session,
            org_id=org_id,
            service_id=service_id,
            category_id=None,
            priority=priority,
            active_only=True,
        )
        if rule:
            return rule

        # Nível 3 — organização (fallback)
        rule = self._find_exact_rule(
            session=session,
            org_id=org_id,
            service_id=None,
            category_id=None,
            priority=priority,
            active_only=True,
        )
        return rule  # pode ser None — ticket fora dos cálculos de SLA

    # -----------------------------------------------------------------------
    # PRIVADO
    # -----------------------------------------------------------------------

    def _find_exact_rule(
        self,
        *,
        session: Session,
        org_id: int,
        service_id: Optional[int],
        category_id: Optional[int],
        priority: TicketPriorityEnum,
        active_only: bool = False,
    ) -> Optional[SLARule]:
        """
        Procura uma regra com a combinação exacta de campos.
        NULL é tratado como "não especificado" — o filtro usa IS NULL
        quando o valor é None para garantir matching correcto no PostgreSQL.
        """
        stmt = (
            select(SLARule)
            .where(SLARule.organizationID == org_id)
            .where(SLARule.priority == priority)
        )

        if service_id is None:
            stmt = stmt.where(SLARule.serviceID.is_(None))
        else:
            stmt = stmt.where(SLARule.serviceID == service_id)

        if category_id is None:
            stmt = stmt.where(SLARule.categoryID.is_(None))
        else:
            stmt = stmt.where(SLARule.categoryID == category_id)

        if active_only:
            stmt = stmt.where(SLARule.isActive == True)  # noqa: E712

        return session.exec(stmt).first()