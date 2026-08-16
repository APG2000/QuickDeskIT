import logging
from datetime import datetime
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from src.Enums.TicketPriorityEnum import TicketPriorityEnum
from src.core.deps import OrgAdminRequired, SessionDep
from src.services.analyticsService import AnalyticsFilters, AnalyticsService

logger = logging.getLogger(__name__)
router = APIRouter()
analytics_service = AnalyticsService()


# ---------------------------------------------------------------------------
# Parâmetros de filtragem — reutilizados em todos os endpoints
# ---------------------------------------------------------------------------

def _build_filters(
    date_from: Optional[datetime],
    date_to: Optional[datetime],
    worker_id: Optional[UUID],
    category_id: Optional[int],
    service_id: Optional[int],
    priority: Optional[TicketPriorityEnum],
) -> AnalyticsFilters:
    return AnalyticsFilters(
        date_from=date_from,
        date_to=date_to,
        worker_id=worker_id,
        category_id=category_id,
        service_id=service_id,
        priority=priority,
    )


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------

@router.get(
    "/organization/{org_id}/dashboard",
    dependencies=[OrgAdminRequired],
    summary="Get analytics dashboard",
    description=(
        "Returns all dashboard KPIs for the organization in a single response: "
        "ticket counts by status, SLA compliance rate, active SLA breaches, "
        "average first response and resolution times, ticket volume over time, "
        "distribution by priority, and customer satisfaction metrics. "
        "All filters are applied uniformly to every KPI. "
        "SLA compliance rate is null when no SLA rules are configured."
    ),
)
def get_dashboard(
    org_id: int,
    session: SessionDep,
    date_from: Optional[datetime] = Query(default=None, description="Filter tickets created on or after this datetime (ISO 8601)"),
    date_to: Optional[datetime] = Query(default=None, description="Filter tickets created on or before this datetime (ISO 8601)"),
    worker_id: Optional[UUID] = Query(default=None, description="Filter by assigned worker UUID"),
    category_id: Optional[int] = Query(default=None, description="Filter by category ID"),
    service_id: Optional[int] = Query(default=None, description="Filter by service ID"),
    priority: Optional[TicketPriorityEnum] = Query(default=None, description="Filter by ticket priority"),
):
    try:
        filters = _build_filters(date_from, date_to, worker_id, category_id, service_id, priority)
        result = analytics_service.get_dashboard(session=session, org_id=org_id, filters=filters)

        # Serializar dataclass para dict para resposta JSON
        return {
            "organization_id": result.organization_id,
            "total_tickets_by_status": result.total_tickets_by_status,
            "sla_compliance_rate": result.sla_compliance_rate,
            "tickets_in_breach": result.tickets_in_breach,
            "avg_first_response_hours": result.avg_first_response_hours,
            "avg_resolution_hours": result.avg_resolution_hours,
            "ticket_volume_over_time": result.ticket_volume_over_time,
            "tickets_by_priority": result.tickets_by_priority,
            "satisfaction": result.satisfaction,
        }
    except Exception:
        logger.exception("analytics.dashboard_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while calculating dashboard metrics.",
        )


# ---------------------------------------------------------------------------
# SLA Breaches
# ---------------------------------------------------------------------------

@router.get(
    "/organization/{org_id}/sla-breaches",
    dependencies=[OrgAdminRequired],
    summary="Get active SLA breaches",
    description=(
        "Returns a list of currently active tickets (OPEN, IN_PROGRESS, REOPENED) "
        "that are in SLA breach. "
        "Breach types: RESOLUTION (elapsed time exceeds resolution target) or "
        "FIRST_RESPONSE (no assignment yet and elapsed time exceeds first response target). "
        "Results are ordered by hours_overdue descending (most urgent first). "
        "Tickets without a matching SLA rule are excluded."
    ),
)
def get_sla_breaches(
    org_id: int,
    session: SessionDep,
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    worker_id: Optional[UUID] = Query(default=None),
    category_id: Optional[int] = Query(default=None),
    service_id: Optional[int] = Query(default=None),
    priority: Optional[TicketPriorityEnum] = Query(default=None),
):
    try:
        filters = _build_filters(date_from, date_to, worker_id, category_id, service_id, priority)
        breaches = analytics_service.get_sla_breaches(session=session, org_id=org_id, filters=filters)

        return [
            {
                "ticket_id": b.ticket_id,
                "priority": b.priority,
                "status": b.status,
                "created_at": b.created_at,
                "assigned_worker_name": b.assigned_worker_name,
                "hours_overdue": b.hours_overdue,
                "breach_type": b.breach_type,
                "sla_target_hours": b.sla_target_hours,
            }
            for b in breaches
        ]
    except Exception:
        logger.exception("analytics.breaches_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while detecting SLA breaches.",
        )


# ---------------------------------------------------------------------------
# Worker Performance
# ---------------------------------------------------------------------------

@router.get(
    "/organization/{org_id}/worker-performance",
    dependencies=[OrgAdminRequired],
    summary="Get worker performance metrics",
    description=(
        "Returns performance metrics for each worker of the organization "
        "who has at least one ticket assigned in the filtered period. "
        "Metrics include: total tickets assigned, tickets closed, "
        "average resolution time, average customer rating, and SLA compliance rate. "
        "Results are ordered by tickets_closed descending."
    ),
)
def get_worker_performance(
    org_id: int,
    session: SessionDep,
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    worker_id: Optional[UUID] = Query(default=None),
    category_id: Optional[int] = Query(default=None),
    service_id: Optional[int] = Query(default=None),
    priority: Optional[TicketPriorityEnum] = Query(default=None),
):
    try:
        filters = _build_filters(date_from, date_to, worker_id, category_id, service_id, priority)
        workers = analytics_service.get_worker_performance(session=session, org_id=org_id, filters=filters)

        return [
            {
                "worker_id": str(w.worker_id),
                "worker_name": w.worker_name,
                "total_assigned": w.total_assigned,
                "tickets_closed": w.tickets_closed,
                "avg_resolution_hours": w.avg_resolution_hours,
                "avg_rating": w.avg_rating,
                "sla_compliance_rate": w.sla_compliance_rate,
            }
            for w in workers
        ]
    except Exception:
        logger.exception("analytics.worker_performance_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while calculating worker performance.",
        )


# ---------------------------------------------------------------------------
# Export CSV
# ---------------------------------------------------------------------------

@router.get(
    "/organization/{org_id}/export/csv",
    dependencies=[OrgAdminRequired],
    summary="Export analytics data as CSV",
    description=(
        "Exports ticket-level analytics data as a CSV file reflecting the currently "
        "applied filters. Each row represents one ticket with its calculated metrics: "
        "status, priority, service, category, timestamps, assigned worker, creator, "
        "first response time, resolution time, and SLA compliance. "
        "Tickets without a matching SLA rule have sla_compliant as empty."
    ),
    response_class=StreamingResponse,
)
def export_csv(
    org_id: int,
    session: SessionDep,
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    worker_id: Optional[UUID] = Query(default=None),
    category_id: Optional[int] = Query(default=None),
    service_id: Optional[int] = Query(default=None),
    priority: Optional[TicketPriorityEnum] = Query(default=None),
):
    try:
        filters = _build_filters(date_from, date_to, worker_id, category_id, service_id, priority)
        csv_content = analytics_service.generate_csv(session=session, org_id=org_id, filters=filters)
        filename = f"quickdesk_analytics_org{org_id}.csv"
        return StreamingResponse(
            iter([csv_content]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={filename}"},
        )
    except Exception:
        logger.exception("analytics.csv_export_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while generating CSV export.",
        )


# ---------------------------------------------------------------------------
# Export PDF
# ---------------------------------------------------------------------------

@router.get(
    "/organization/{org_id}/export/pdf",
    dependencies=[OrgAdminRequired],
    summary="Export analytics dashboard as PDF",
    description=(
        "Exports a PDF snapshot of the analytics dashboard reflecting the currently "
        "applied filters. The PDF includes: KPI summary table, horizontal bar chart "
        "for tickets by status, pie chart for tickets by priority, line chart for "
        "ticket volume over time, active breaches table, and worker performance table. "
        "Charts are generated natively via reportlab.graphics — no external dependencies."
    ),
    response_class=StreamingResponse,
)
def export_pdf(
    org_id: int,
    session: SessionDep,
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    worker_id: Optional[UUID] = Query(default=None),
    category_id: Optional[int] = Query(default=None),
    service_id: Optional[int] = Query(default=None),
    priority: Optional[TicketPriorityEnum] = Query(default=None),
):
    try:
        filters = _build_filters(date_from, date_to, worker_id, category_id, service_id, priority)
        pdf_bytes = analytics_service.generate_pdf(session=session, org_id=org_id, filters=filters)
        filename = f"quickdesk_dashboard_org{org_id}.pdf"
        return StreamingResponse(
            iter([pdf_bytes]),
            media_type="application/octet-stream",  # api-client só trata blob para octet-stream
            headers={"Content-Disposition": f"attachment; filename={filename}"},
        )
    except ImportError:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="PDF export requires reportlab. Add 'reportlab' to pyproject.toml dependencies.",
        )
    except Exception:
        logger.exception("analytics.pdf_export_error org_id=%s", org_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while generating PDF export.",
        )