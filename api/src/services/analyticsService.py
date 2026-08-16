import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from sqlmodel import Session, select, func

from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.Enums.TicketStatusEnum import TicketStatusEnum
from src.models.Ticket import TicketAssignment, TicketBase, TicketRating
from src.models.worker_specialization import WorkerProfile
from src.services.slaService import SLAService

logger = logging.getLogger(__name__)

# Status considerados "activos" para breach detection
_ACTIVE_STATUSES = {
    TicketStatusEnum.OPEN,
    TicketStatusEnum.IN_PROGRESS,
    TicketStatusEnum.REOPENED,
}


# ---------------------------------------------------------------------------
# Filtros — partilhados por todos os métodos do serviço
# ---------------------------------------------------------------------------

@dataclass
class AnalyticsFilters:
    """
    Parâmetros de filtragem opcionais aplicados a todas as queries de analytics.
    Todos os campos são opcionais — sem valor significa "sem filtro".
    """
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    worker_id: Optional[UUID] = None
    category_id: Optional[int] = None
    service_id: Optional[int] = None
    priority: Optional[TicketPriorityEnum] = None


# ---------------------------------------------------------------------------
# DTOs de resposta — definidos aqui para uso pelo router
# ---------------------------------------------------------------------------

@dataclass
class TicketVolumePoint:
    date: str          # "YYYY-MM-DD"
    count: int


@dataclass
class SLABreachRead:
    ticket_id: int
    priority: TicketPriorityEnum
    status: TicketStatusEnum
    created_at: datetime
    assigned_worker_name: Optional[str]
    hours_overdue: float
    breach_type: str        # "FIRST_RESPONSE" | "RESOLUTION"
    sla_target_hours: float


@dataclass
class WorkerPerformanceRead:
    worker_id: UUID
    worker_name: str
    total_assigned: int
    tickets_closed: int
    avg_resolution_hours: Optional[float]
    avg_rating: Optional[float]
    sla_compliance_rate: Optional[float]


@dataclass
class DashboardRead:
    organization_id: int
    total_tickets_by_status: dict
    sla_compliance_rate: Optional[float]        # None se não há regras SLA configuradas
    tickets_in_breach: int
    avg_first_response_hours: Optional[float]
    avg_resolution_hours: Optional[float]
    ticket_volume_over_time: list
    tickets_by_priority: dict
    satisfaction: dict                          # estrutura existente de get_organization_rating_overview


# ---------------------------------------------------------------------------
# Serviço
# ---------------------------------------------------------------------------

class AnalyticsService:

    def __init__(self):
        self._sla_service = SLAService()

    # -----------------------------------------------------------------------
    # Dashboard — ponto de entrada principal
    # -----------------------------------------------------------------------

    def get_dashboard(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> DashboardRead:
        """
        Agrega todos os KPIs do dashboard numa única chamada.
        Cada KPI é calculado de forma independente para isolar erros.
        """
        tickets = self._get_filtered_tickets(session=session, org_id=org_id, filters=filters)

        total_by_status = self._count_by_status(tickets)
        tickets_by_priority = self._count_by_priority(tickets)
        volume_over_time = self._volume_over_time(tickets)

        closed_tickets = [t for t in tickets if t.ticketStatus == TicketStatusEnum.CLOSED and t.closedAt is not None]

        avg_first_response = self._avg_first_response_hours(
            session=session, tickets=closed_tickets,
        )
        avg_resolution = self._avg_resolution_hours(closed_tickets)

        compliance_rate = self._sla_compliance_rate(
            session=session, tickets=closed_tickets,
        )

        active_tickets = [t for t in tickets if t.ticketStatus in _ACTIVE_STATUSES]
        breaches = self._detect_breaches(session=session, tickets=active_tickets)
        tickets_in_breach = len(breaches)

        satisfaction = self._get_satisfaction(session=session, org_id=org_id, filters=filters)

        return DashboardRead(
            organization_id=org_id,
            total_tickets_by_status=total_by_status,
            sla_compliance_rate=compliance_rate,
            tickets_in_breach=tickets_in_breach,
            avg_first_response_hours=avg_first_response,
            avg_resolution_hours=avg_resolution,
            ticket_volume_over_time=[
                {"date": p.date, "count": p.count} for p in volume_over_time
            ],
            tickets_by_priority=tickets_by_priority,
            satisfaction=satisfaction,
        )

    # -----------------------------------------------------------------------
    # SLA Breaches — lista detalhada para o endpoint dedicado
    # -----------------------------------------------------------------------

    def get_sla_breaches(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> list[SLABreachRead]:
        """
        Devolve a lista de tickets activos actualmente em breach de SLA.
        Um ticket está em breach se ultrapassou o target de resolução
        ou se ainda não teve primeira resposta (assignment) e ultrapassou
        o target de first response.
        """
        all_tickets = self._get_filtered_tickets(session=session, org_id=org_id, filters=filters)
        active_tickets = [t for t in all_tickets if t.ticketStatus in _ACTIVE_STATUSES]
        return self._detect_breaches(session=session, tickets=active_tickets)

    # -----------------------------------------------------------------------
    # Worker Performance
    # -----------------------------------------------------------------------

    def get_worker_performance(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> list[WorkerPerformanceRead]:
        """
        Devolve métricas de performance para cada worker da organização.
        Apenas workers com pelo menos 1 ticket no período são incluídos.
        """
        workers = session.exec(
            select(WorkerProfile).where(WorkerProfile.organizationID == org_id)
        ).all()

        results = []
        for worker in workers:
            perf = self._calc_worker_performance(
                session=session,
                org_id=org_id,
                worker=worker,
                filters=filters,
            )
            # Apenas incluir workers com actividade no período
            if perf.total_assigned > 0:
                results.append(perf)

        results.sort(key=lambda w: w.tickets_closed, reverse=True)
        return results

    # -----------------------------------------------------------------------
    # Queries base
    # -----------------------------------------------------------------------

    def _get_filtered_tickets(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> list[TicketBase]:
        """
        Carrega os tickets da organização com os filtros aplicados.
        Todos os KPIs operam sobre esta lista — evita queries duplicadas.
        """
        stmt = select(TicketBase).where(TicketBase.organizationID == org_id)

        if filters.date_from:
            date_from = _ensure_aware(filters.date_from)
            stmt = stmt.where(TicketBase.createdAt >= date_from)

        if filters.date_to:
            date_to = _ensure_aware(filters.date_to)
            stmt = stmt.where(TicketBase.createdAt <= date_to)

        if filters.worker_id:
            stmt = stmt.where(TicketBase.assignedTo == filters.worker_id)

        if filters.category_id:
            stmt = stmt.where(TicketBase.categoryID == filters.category_id)

        if filters.service_id:
            stmt = stmt.where(TicketBase.serviceID == filters.service_id)

        if filters.priority:
            stmt = stmt.where(TicketBase.ticketPriority == filters.priority)

        return list(session.exec(stmt).all())

    def _get_first_assignment_map(
        self,
        *,
        session: Session,
        ticket_ids: list[int],
    ) -> dict[int, datetime]:
        """
        Para uma lista de ticket IDs, devolve o primeiro assignedAt de cada ticket.
        Retorna dict: {ticket_id -> first_assignedAt}
        Usa MIN(assignedAt) GROUP BY ticketId numa única query.
        """
        if not ticket_ids:
            return {}

        rows = session.exec(
            select(
                TicketAssignment.ticketId,
                func.min(TicketAssignment.assignedAt).label("first_assigned_at"),
            )
            .where(TicketAssignment.ticketId.in_(ticket_ids))
            .group_by(TicketAssignment.ticketId)
        ).all()

        return {row.ticketId: row.first_assigned_at for row in rows}

    # -----------------------------------------------------------------------
    # KPI: tickets por status
    # -----------------------------------------------------------------------

    def _count_by_status(self, tickets: list[TicketBase]) -> dict:
        counts = {s.value: 0 for s in TicketStatusEnum}
        for t in tickets:
            counts[t.ticketStatus] += 1
        return counts

    # -----------------------------------------------------------------------
    # KPI: tickets por prioridade
    # -----------------------------------------------------------------------

    def _count_by_priority(self, tickets: list[TicketBase]) -> dict:
        counts = {p.value: 0 for p in TicketPriorityEnum}
        for t in tickets:
            counts[t.ticketPriority] += 1
        return counts

    # -----------------------------------------------------------------------
    # KPI: volume por dia
    # -----------------------------------------------------------------------

    def _volume_over_time(self, tickets: list[TicketBase]) -> list[TicketVolumePoint]:
        """
        Agrega o número de tickets criados por dia.
        Ordenado cronologicamente.
        """
        counts: dict[str, int] = {}
        for t in tickets:
            day = _ensure_aware(t.createdAt).strftime("%Y-%m-%d")
            counts[day] = counts.get(day, 0) + 1

        return [
            TicketVolumePoint(date=day, count=count)
            for day, count in sorted(counts.items())
        ]

    # -----------------------------------------------------------------------
    # KPI: avg first response time (horas)
    # -----------------------------------------------------------------------

    def _avg_first_response_hours(
        self,
        *,
        session: Session,
        tickets: list[TicketBase],
    ) -> Optional[float]:
        """
        Calcula o tempo médio de primeira resposta em horas.
        Apenas para tickets fechados que têm pelo menos 1 assignment.
        first_response_time = MIN(assignedAt) - createdAt
        """
        if not tickets:
            return None

        ticket_ids = [t.id for t in tickets if t.id is not None]
        first_assignment_map = self._get_first_assignment_map(
            session=session, ticket_ids=ticket_ids,
        )

        id_to_ticket = {t.id: t for t in tickets}
        response_times = []

        for ticket_id, first_assigned_at in first_assignment_map.items():
            ticket = id_to_ticket.get(ticket_id)
            if ticket is None:
                continue

            created = _ensure_aware(ticket.createdAt)
            assigned = _ensure_aware(first_assigned_at)

            delta_hours = (assigned - created).total_seconds() / 3600
            if delta_hours >= 0:
                response_times.append(delta_hours)

        if not response_times:
            return None

        return round(sum(response_times) / len(response_times), 2)

    # -----------------------------------------------------------------------
    # KPI: avg resolution time (horas)
    # -----------------------------------------------------------------------

    def _avg_resolution_hours(self, tickets: list[TicketBase]) -> Optional[float]:
        """
        Calcula o tempo médio de resolução em horas.
        Apenas para tickets com closedAt preenchido.
        resolution_time = closedAt - createdAt
        """
        times = []
        for t in tickets:
            if t.closedAt is None:
                continue
            created = _ensure_aware(t.createdAt)
            closed = _ensure_aware(t.closedAt)
            delta_hours = (closed - created).total_seconds() / 3600
            if delta_hours >= 0:
                times.append(delta_hours)

        if not times:
            return None

        return round(sum(times) / len(times), 2)

    # -----------------------------------------------------------------------
    # KPI: SLA compliance rate
    # -----------------------------------------------------------------------

    def _sla_compliance_rate(
        self,
        *,
        session: Session,
        tickets: list[TicketBase],
    ) -> Optional[float]:
        """
        Calcula a taxa de compliance de SLA para tickets fechados.

        Um ticket é "compliant" se:
          1. Existe uma regra SLA aplicável (hierarquia: categoria > serviço > organização)
          2. first_response_time <= slaRule.firstResponseHours
          3. resolution_time <= slaRule.resolutionHours

        Tickets sem regra SLA aplicável são excluídos do cálculo.
        Devolve None se nenhum ticket tem regra SLA configurada.
        """
        if not tickets:
            return None

        ticket_ids = [t.id for t in tickets if t.id is not None]
        first_assignment_map = self._get_first_assignment_map(
            session=session, ticket_ids=ticket_ids,
        )

        tickets_with_sla = 0
        tickets_compliant = 0

        for ticket in tickets:
            rule = self._sla_service.resolve_sla_for_ticket(
                session=session, ticket=ticket,
            )
            if rule is None:
                # Sem regra SLA — excluído do cálculo
                continue

            tickets_with_sla += 1

            created = _ensure_aware(ticket.createdAt)
            closed = _ensure_aware(ticket.closedAt)

            # Verificar resolution time
            resolution_hours = (closed - created).total_seconds() / 3600
            resolution_ok = resolution_hours <= rule.resolutionHours

            # Verificar first response time
            first_assigned_at = first_assignment_map.get(ticket.id)
            if first_assigned_at is not None:
                assigned = _ensure_aware(first_assigned_at)
                response_hours = (assigned - created).total_seconds() / 3600
                response_ok = response_hours <= rule.firstResponseHours
            else:
                # Ticket fechado sem assignment — first response violada por definição
                response_ok = False

            if resolution_ok and response_ok:
                tickets_compliant += 1

        if tickets_with_sla == 0:
            return None

        return round((tickets_compliant / tickets_with_sla) * 100, 2)

    # -----------------------------------------------------------------------
    # Breach detection
    # -----------------------------------------------------------------------

    def _detect_breaches(
        self,
        *,
        session: Session,
        tickets: list[TicketBase],
    ) -> list[SLABreachRead]:
        """
        Para cada ticket activo, verifica se está em breach de SLA.

        Breach de FIRST_RESPONSE: sem assignment E now - createdAt > firstResponseHours
        Breach de RESOLUTION: now - createdAt > resolutionHours (independentemente de ter assignment)

        Um ticket pode ter apenas um tipo de breach reportado:
          - Se em breach de first response → reporta FIRST_RESPONSE
          - Se em breach de resolução → reporta RESOLUTION
          - Se em ambos → reporta RESOLUTION (mais grave)
        """
        if not tickets:
            return []

        ticket_ids = [t.id for t in tickets if t.id is not None]
        first_assignment_map = self._get_first_assignment_map(
            session=session, ticket_ids=ticket_ids,
        )

        now = datetime.now(timezone.utc)
        breaches = []

        for ticket in tickets:
            rule = self._sla_service.resolve_sla_for_ticket(
                session=session, ticket=ticket,
            )
            if rule is None:
                continue

            created = _ensure_aware(ticket.createdAt)
            elapsed_hours = (now - created).total_seconds() / 3600

            # Verificar breach de resolução (mais grave — verificar primeiro)
            if elapsed_hours > rule.resolutionHours:
                breaches.append(SLABreachRead(
                    ticket_id=ticket.id,
                    priority=ticket.ticketPriority,
                    status=ticket.ticketStatus,
                    created_at=ticket.createdAt,
                    assigned_worker_name=ticket.assignedWorkerName,
                    hours_overdue=round(elapsed_hours - rule.resolutionHours, 2),
                    breach_type="RESOLUTION",
                    sla_target_hours=rule.resolutionHours,
                ))
                continue

            # Verificar breach de first response (sem assignment)
            has_assignment = ticket.id in first_assignment_map
            if not has_assignment and elapsed_hours > rule.firstResponseHours:
                breaches.append(SLABreachRead(
                    ticket_id=ticket.id,
                    priority=ticket.ticketPriority,
                    status=ticket.ticketStatus,
                    created_at=ticket.createdAt,
                    assigned_worker_name=None,
                    hours_overdue=round(elapsed_hours - rule.firstResponseHours, 2),
                    breach_type="FIRST_RESPONSE",
                    sla_target_hours=rule.firstResponseHours,
                ))

        # Ordenar por horas de atraso decrescente (mais urgentes primeiro)
        breaches.sort(key=lambda b: b.hours_overdue, reverse=True)
        return breaches

    # -----------------------------------------------------------------------
    # Worker performance
    # -----------------------------------------------------------------------

    def _calc_worker_performance(
        self,
        *,
        session: Session,
        org_id: int,
        worker: WorkerProfile,
        filters: AnalyticsFilters,
    ) -> WorkerPerformanceRead:
        """
        Calcula todas as métricas de performance para um worker específico.
        Aplica os mesmos filtros de data que o dashboard.
        """
        # Filtrar tickets atribuídos a este worker
        worker_filters = AnalyticsFilters(
            date_from=filters.date_from,
            date_to=filters.date_to,
            worker_id=worker.workerID,
            category_id=filters.category_id,
            service_id=filters.service_id,
            priority=filters.priority,
        )

        tickets = self._get_filtered_tickets(
            session=session, org_id=org_id, filters=worker_filters,
        )

        total_assigned = len(tickets)
        closed_tickets = [
            t for t in tickets
            if t.ticketStatus == TicketStatusEnum.CLOSED and t.closedAt is not None
        ]
        tickets_closed = len(closed_tickets)

        avg_resolution = self._avg_resolution_hours(closed_tickets)

        # Média de rating para tickets deste worker
        avg_rating = self._avg_rating_for_worker(
            session=session, worker_id=worker.workerID, ticket_ids=[t.id for t in closed_tickets if t.id],
        )

        # Compliance rate para tickets fechados deste worker
        compliance_rate = self._sla_compliance_rate(
            session=session, tickets=closed_tickets,
        )

        return WorkerPerformanceRead(
            worker_id=worker.workerID,
            worker_name=worker.workerName,
            total_assigned=total_assigned,
            tickets_closed=tickets_closed,
            avg_resolution_hours=avg_resolution,
            avg_rating=avg_rating,
            sla_compliance_rate=compliance_rate,
        )

    def _avg_rating_for_worker(
        self,
        *,
        session: Session,
        worker_id: UUID,
        ticket_ids: list[int],
    ) -> Optional[float]:
        """
        Média de rating dos tickets fechados atribuídos a este worker.
        """
        if not ticket_ids:
            return None

        ratings = session.exec(
            select(TicketRating)
            .where(TicketRating.ticketId.in_(ticket_ids))
        ).all()

        if not ratings:
            return None

        return round(sum(r.rating for r in ratings) / len(ratings), 2)

    # -----------------------------------------------------------------------
    # Satisfação — reutiliza lógica existente
    # -----------------------------------------------------------------------

    def _get_satisfaction(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> dict:
        """
        Calcula métricas de satisfação com base no TicketRating.
        Aplica filtros de data e worker quando presentes.
        Segue a mesma lógica de get_organization_rating_overview do TicketBaseService,
        mas com suporte a filtros adicionais.
        """
        from datetime import timedelta

        stmt = (
            select(TicketRating)
            .join(TicketBase, TicketRating.ticketId == TicketBase.id)
            .where(TicketBase.organizationID == org_id)
        )

        if filters.date_from:
            stmt = stmt.where(TicketBase.createdAt >= _ensure_aware(filters.date_from))
        if filters.date_to:
            stmt = stmt.where(TicketBase.createdAt <= _ensure_aware(filters.date_to))
        if filters.worker_id:
            stmt = stmt.where(TicketBase.assignedTo == filters.worker_id)
        if filters.category_id:
            stmt = stmt.where(TicketBase.categoryID == filters.category_id)
        if filters.service_id:
            stmt = stmt.where(TicketBase.serviceID == filters.service_id)

        raw = session.exec(stmt).all()

        if not raw:
            return {
                "average_rating": None,
                "total_ratings": 0,
                "ratings_by_star": [{"stars": i, "count": 0} for i in range(1, 6)],
                "this_month_average": None,
                "this_month_total": 0,
                "last_week_average": None,
                "last_week_total": 0,
            }

        now = datetime.now(timezone.utc)
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        last_week_start = now - timedelta(days=7)

        by_star = {i: 0 for i in range(1, 6)}
        this_month = []
        last_week = []

        for r in raw:
            by_star[r.rating] += 1
            created = _ensure_aware(r.createdAt)
            if created >= month_start:
                this_month.append(r.rating)
            if created >= last_week_start:
                last_week.append(r.rating)

        def _avg(vals: list) -> Optional[float]:
            return round(sum(vals) / len(vals), 2) if vals else None

        return {
            "average_rating": _avg([r.rating for r in raw]),
            "total_ratings": len(raw),
            "ratings_by_star": [{"stars": s, "count": c} for s, c in by_star.items()],
            "this_month_average": _avg(this_month),
            "this_month_total": len(this_month),
            "last_week_average": _avg(last_week),
            "last_week_total": len(last_week),
        }

    # -----------------------------------------------------------------------
    # Export helpers — usados pelo router de export (Etapa 4)
    # -----------------------------------------------------------------------

    def get_export_data(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> list[dict]:
        """
        Devolve os dados do dashboard em formato tabular (list of dicts)
        para uso nos exports CSV e PDF.
        Cada linha representa um ticket com os seus KPIs calculados.
        """
        tickets = self._get_filtered_tickets(session=session, org_id=org_id, filters=filters)

        ticket_ids = [t.id for t in tickets if t.id is not None]
        first_assignment_map = self._get_first_assignment_map(
            session=session, ticket_ids=ticket_ids,
        )

        now = datetime.now(timezone.utc)
        rows = []

        for ticket in tickets:
            created = _ensure_aware(ticket.createdAt)

            # Resolution time
            if ticket.closedAt is not None:
                closed = _ensure_aware(ticket.closedAt)
                resolution_hours = round((closed - created).total_seconds() / 3600, 2)
            else:
                resolution_hours = None

            # First response time
            first_assigned_at = first_assignment_map.get(ticket.id)
            if first_assigned_at is not None:
                assigned = _ensure_aware(first_assigned_at)
                first_response_hours = round((assigned - created).total_seconds() / 3600, 2)
            else:
                first_response_hours = None

            # SLA
            rule = self._sla_service.resolve_sla_for_ticket(session=session, ticket=ticket)
            sla_compliant = None
            if rule and ticket.closedAt is not None:
                res_ok = resolution_hours is not None and resolution_hours <= rule.resolutionHours
                resp_ok = first_response_hours is not None and first_response_hours <= rule.firstResponseHours
                sla_compliant = res_ok and resp_ok

            rows.append({
                "ticket_id": ticket.id,
                "status": ticket.ticketStatus,
                "priority": ticket.ticketPriority,
                "service": ticket.serviceName or "",
                "category": ticket.categoryName or "",
                "created_at": ticket.createdAt.isoformat() if ticket.createdAt else "",
                "closed_at": ticket.closedAt.isoformat() if ticket.closedAt else "",
                "assigned_worker": ticket.assignedWorkerName or "",
                "creator": ticket.creatorName or "",
                "first_response_hours": first_response_hours,
                "resolution_hours": resolution_hours,
                "sla_compliant": sla_compliant,
            })

        return rows

    # -----------------------------------------------------------------------
    # Export — CSV
    # -----------------------------------------------------------------------

    def generate_csv(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> str:
        """
        Gera o conteúdo CSV dos dados de analytics com os filtros aplicados.
        Devolve uma string UTF-8 pronta a ser enviada como StreamingResponse.
        Cada linha representa um ticket com os seus KPIs calculados.
        """
        import csv
        import io

        rows = self.get_export_data(session=session, org_id=org_id, filters=filters)

        output = io.StringIO()
        fieldnames = [
            "ticket_id", "status", "priority", "service", "category",
            "created_at", "closed_at", "assigned_worker", "creator",
            "first_response_hours", "resolution_hours", "sla_compliant",
        ]
        writer = csv.DictWriter(output, fieldnames=fieldnames)
        writer.writeheader()

        for row in rows:
            writer.writerow({k: ("" if v is None else v) for k, v in row.items()})

        return output.getvalue()

    # -----------------------------------------------------------------------
    # Export — PDF
    # -----------------------------------------------------------------------

    def generate_pdf(
        self,
        *,
        session: Session,
        org_id: int,
        filters: AnalyticsFilters,
    ) -> bytes:
        """
        Gera o PDF do dashboard de analytics com os filtros aplicados.
        Devolve os bytes do PDF prontos a ser enviados como StreamingResponse.

        Gráficos incluídos (via reportlab.graphics — sem dependências externas):
          - HorizontalBarChart: tickets by status
          - Pie: tickets by priority
          - LinePlot: ticket volume over time

        Tabelas incluídas:
          - KPI summary
          - Active SLA breaches (top 10)
          - Worker performance

        Lança ImportError se reportlab não estiver instalado.
        """
        import io

        from reportlab.graphics.charts.barcharts import HorizontalBarChart
        from reportlab.graphics.charts.legends import Legend
        from reportlab.graphics.charts.lineplots import LinePlot
        from reportlab.graphics.charts.piecharts import Pie
        from reportlab.graphics.shapes import Drawing, String
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib.units import cm
        from reportlab.platypus import (
            Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle,
        )

        # Paleta de cores consistente
        BLUE_DARK  = colors.HexColor("#1e3a5f")
        BLUE_MID   = colors.HexColor("#2e6da4")
        RED_DARK   = colors.HexColor("#c0392b")
        GREY_LIGHT = colors.HexColor("#f5f5f5")
        GREY_MID   = colors.HexColor("#cccccc")
        CHART_PALETTE = [
            colors.HexColor("#2e6da4"),
            colors.HexColor("#27ae60"),
            colors.HexColor("#e67e22"),
            colors.HexColor("#c0392b"),
            colors.HexColor("#8e44ad"),
        ]

        # --- Helpers de estilo de tabela ---

        def _table_style(header_color):
            return TableStyle([
                ("BACKGROUND",     (0, 0), (-1, 0), header_color),
                ("TEXTCOLOR",      (0, 0), (-1, 0), colors.white),
                ("FONTNAME",       (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE",       (0, 0), (-1, -1), 9),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, GREY_LIGHT]),
                ("GRID",           (0, 0), (-1, -1), 0.5, GREY_MID),
                ("LEFTPADDING",    (0, 0), (-1, -1), 6),
                ("RIGHTPADDING",   (0, 0), (-1, -1), 6),
                ("TOPPADDING",     (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING",  (0, 0), (-1, -1), 4),
            ])

        # --- Helpers de gráficos ---

        def _bar_chart(labels: list, values: list) -> Drawing:
            """HorizontalBarChart — tickets by status."""
            n = len(labels)
            chart_height = max(4 * cm, n * 1.0 * cm)
            drawing = Drawing(15 * cm, chart_height + 1.5 * cm)

            chart = HorizontalBarChart()
            chart.x = 3.5 * cm
            chart.y = 0.5 * cm
            chart.width = 10 * cm
            chart.height = chart_height

            chart.data = [values]
            chart.categoryAxis.categoryNames = labels
            chart.categoryAxis.labels.fontSize = 8
            chart.categoryAxis.labels.boxAnchor = "e"
            chart.categoryAxis.labels.dx = -4
            chart.valueAxis.valueMin = 0
            chart.valueAxis.valueMax = max(values) + 1 if values else 1
            chart.valueAxis.valueStep = max(1, (max(values) + 1) // 5) if values else 1
            chart.valueAxis.labels.fontSize = 8
            chart.bars[0].fillColor = BLUE_MID
            chart.bars[0].strokeColor = colors.white
            chart.bars[0].strokeWidth = 0.5

            drawing.add(chart)
            return drawing

        def _pie_chart(labels: list, values: list) -> Drawing:
            """Pie chart com legenda lateral — tickets by priority."""
            drawing = Drawing(15 * cm, 7 * cm)

            pie = Pie()
            pie.x = 1 * cm
            pie.y = 0.5 * cm
            pie.width = 5.5 * cm
            pie.height = 5.5 * cm
            pie.data = values if any(v > 0 for v in values) else [1]
            pie.labels = None
            pie.sideLabels = False
            pie.simpleLabels = True

            for i in range(len(pie.data)):
                pie.slices[i].fillColor = CHART_PALETTE[i % len(CHART_PALETTE)]
                pie.slices[i].strokeColor = colors.white
                pie.slices[i].strokeWidth = 1

            drawing.add(pie)

            legend = Legend()
            legend.x = 7.5 * cm
            legend.y = 5.5 * cm
            legend.dx = 0.6 * cm
            legend.dy = 0.35 * cm
            legend.deltax = 0.8 * cm
            legend.deltay = 0.5 * cm
            legend.fontSize = 8
            legend.alignment = "left"
            legend.colorNamePairs = [
                (CHART_PALETTE[i % len(CHART_PALETTE)], f"{labels[i]}: {values[i]}")
                for i in range(len(labels))
            ]
            drawing.add(legend)
            return drawing

        def _line_chart(volume_points: list) -> Drawing:
            """
            LinePlot — ticket volume over time.
            Eixo X usa índices inteiros; datas anotadas manualmente
            porque LinePlot não aceita strings directamente no eixo X.
            """
            n = len(volume_points)
            drawing = Drawing(15 * cm, 6 * cm)

            if n == 0:
                drawing.add(String(
                    7.5 * cm, 3 * cm, "No data in selected period",
                    fontSize=9, fillColor=colors.grey, textAnchor="middle",
                ))
                return drawing

            values = [(float(i), float(p["count"])) for i, p in enumerate(volume_points)]
            max_count = max(p["count"] for p in volume_points)

            chart = LinePlot()
            chart.x = 1.5 * cm
            chart.y = 1.2 * cm
            chart.width = 12 * cm
            chart.height = 4 * cm
            chart.data = [values]
            chart.lines[0].strokeColor = BLUE_MID
            chart.lines[0].strokeWidth = 1.5
            chart.lines[0].symbol = None
            chart.xValueAxis.valueMin = 0
            chart.xValueAxis.valueMax = max(n - 1, 1)
            chart.xValueAxis.valueStep = max(1, (n - 1) // 6)
            chart.xValueAxis.labels.fontSize = 7
            chart.xValueAxis.labelTextFormat = ""
            chart.yValueAxis.valueMin = 0
            chart.yValueAxis.valueMax = max_count + 1
            chart.yValueAxis.valueStep = max(1, (max_count + 1) // 5)
            chart.yValueAxis.labels.fontSize = 8

            drawing.add(chart)

            # Anotar datas no eixo X: primeiro, último e até 4 intermédios
            step = max(1, n // 5)
            annotated = sorted(set(list(range(0, n, step)) + [n - 1]))
            for idx in annotated:
                x_ratio = idx / max(n - 1, 1)
                x_pos = chart.x + x_ratio * chart.width
                label = volume_points[idx]["date"][5:]  # "MM-DD"
                drawing.add(String(
                    x_pos, 0.3 * cm, label,
                    fontSize=6.5,
                    fillColor=colors.HexColor("#555555"),
                    textAnchor="middle",
                ))

            return drawing

        # --- Recolher dados ---
        dashboard = self.get_dashboard(session=session, org_id=org_id, filters=filters)
        workers   = self.get_worker_performance(session=session, org_id=org_id, filters=filters)
        breaches  = self.get_sla_breaches(session=session, org_id=org_id, filters=filters)

        # --- Montar documento ---
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=2 * cm,
            leftMargin=2 * cm,
            topMargin=2 * cm,
            bottomMargin=2 * cm,
        )

        styles       = getSampleStyleSheet()
        title_style  = styles["Title"]
        h2_style     = styles["Heading2"]
        normal_style = styles["Normal"]
        elements     = []

        # Título
        generated_at = datetime.now().strftime("%Y-%m-%d %H:%M UTC")
        elements.append(Paragraph("QuickDesk — Analytics Dashboard", title_style))
        elements.append(Paragraph(
            f"Organization ID: {org_id} | Generated: {generated_at}", normal_style,
        ))
        elements.append(Spacer(1, 0.4 * cm))

        # Filtros aplicados
        filter_parts = []
        if filters.date_from:
            filter_parts.append(f"From: {filters.date_from.strftime('%Y-%m-%d')}")
        if filters.date_to:
            filter_parts.append(f"To: {filters.date_to.strftime('%Y-%m-%d')}")
        if filters.priority:
            filter_parts.append(f"Priority: {filters.priority}")
        if filter_parts:
            elements.append(Paragraph(f"Filters: {' | '.join(filter_parts)}", normal_style))
            elements.append(Spacer(1, 0.3 * cm))

        # KPI summary (tabela)
        elements.append(Paragraph("Key Performance Indicators", h2_style))
        compliance_str    = (
            f"{dashboard.sla_compliance_rate:.1f}%"
            if dashboard.sla_compliance_rate is not None
            else "N/A (no SLA rules configured)"
        )
        avg_response_str  = (
            f"{dashboard.avg_first_response_hours:.2f}h"
            if dashboard.avg_first_response_hours is not None else "N/A"
        )
        avg_resolution_str = (
            f"{dashboard.avg_resolution_hours:.2f}h"
            if dashboard.avg_resolution_hours is not None else "N/A"
        )
        kpi_data = [
            ["Metric", "Value"],
            ["SLA Compliance Rate",     compliance_str],
            ["Active SLA Breaches",     str(dashboard.tickets_in_breach)],
            ["Avg First Response Time", avg_response_str],
            ["Avg Resolution Time",     avg_resolution_str],
            ["Total Ratings",           str(dashboard.satisfaction.get("total_ratings", 0))],
            ["Avg Customer Rating",     str(dashboard.satisfaction.get("average_rating") or "N/A")],
        ]
        kpi_table = Table(kpi_data, colWidths=[10 * cm, 7 * cm])
        kpi_table.setStyle(_table_style(BLUE_DARK))
        elements.append(kpi_table)
        elements.append(Spacer(1, 0.6 * cm))

        # Gráfico: tickets by status
        elements.append(Paragraph("Tickets by Status", h2_style))
        status_items = [(k, v) for k, v in dashboard.total_tickets_by_status.items() if v > 0]
        if status_items:
            s_labels, s_values = zip(*status_items)
            elements.append(_bar_chart(list(s_labels), list(s_values)))
        else:
            elements.append(Paragraph("No ticket data for the selected filters.", normal_style))
        elements.append(Spacer(1, 0.6 * cm))

        # Gráfico: tickets by priority
        elements.append(Paragraph("Tickets by Priority", h2_style))
        p_items  = list(dashboard.tickets_by_priority.items())
        p_labels = [k for k, _ in p_items]
        p_values = [v for _, v in p_items]
        elements.append(_pie_chart(p_labels, p_values))
        elements.append(Spacer(1, 0.6 * cm))

        # Gráfico: volume over time
        elements.append(Paragraph("Ticket Volume Over Time", h2_style))
        elements.append(_line_chart(dashboard.ticket_volume_over_time))
        elements.append(Spacer(1, 0.6 * cm))

        # Tabela: active breaches (top 10)
        if breaches:
            elements.append(Paragraph(
                f"Active SLA Breaches (showing {min(10, len(breaches))} of {len(breaches)})",
                h2_style,
            ))
            breach_data = [["Ticket ID", "Priority", "Status", "Breach Type", "Hours Overdue"]]
            for b in breaches[:10]:
                breach_data.append([
                    str(b.ticket_id), b.priority, b.status,
                    b.breach_type, f"{b.hours_overdue:.1f}h",
                ])
            breach_table = Table(
                breach_data,
                colWidths=[3 * cm, 3.5 * cm, 3.5 * cm, 4 * cm, 3 * cm],
            )
            breach_table.setStyle(_table_style(RED_DARK))
            elements.append(breach_table)
            elements.append(Spacer(1, 0.6 * cm))

        # Tabela: worker performance
        if workers:
            elements.append(Paragraph("Worker Performance", h2_style))
            worker_data = [
                ["Worker", "Assigned", "Closed", "Avg Resolution", "Avg Rating", "SLA Compliance"],
            ]
            for w in workers:
                worker_data.append([
                    w.worker_name,
                    str(w.total_assigned),
                    str(w.tickets_closed),
                    f"{w.avg_resolution_hours:.1f}h" if w.avg_resolution_hours is not None else "N/A",
                    f"{w.avg_rating:.1f}"            if w.avg_rating            is not None else "N/A",
                    f"{w.sla_compliance_rate:.1f}%"  if w.sla_compliance_rate  is not None else "N/A",
                ])
            worker_table = Table(
                worker_data,
                colWidths=[4.5 * cm, 2.2 * cm, 2.2 * cm, 3 * cm, 2.5 * cm, 3.5 * cm],
            )
            worker_table.setStyle(_table_style(BLUE_DARK))
            elements.append(worker_table)

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()


# ---------------------------------------------------------------------------
# Utilitário interno — normalização de datetimes
# ---------------------------------------------------------------------------

def _ensure_aware(dt: datetime) -> datetime:
    """
    Garante que um datetime tem timezone info (UTC).
    Necessário porque o PostgreSQL pode devolver datetimes offset-naive.
    Segue a convenção documentada no CLAUDE.md.
    """
    if dt is None:
        return dt
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt