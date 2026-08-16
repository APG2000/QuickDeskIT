import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { BarChart2, Clock, AlertTriangle, CheckCircle, Star, Download, FileText, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";

import {
  getDashboard,
  getSLABreaches,
  getWorkerPerformance,
  exportCSV,
  exportPDF,
  triggerDownload,
  type AnalyticsFilters,
} from "@/Services/AnalyticsService";

import { ServicesCatalog } from "@/Services/ServicesCatalog";
import { getAllWorkersWithSpecializations } from "@/Services/WorkerSpecializationService";
import { AnalyticsFiltersPanel } from "@/components/admin/analytics/AnalyticsFilters";
import { KpiCard } from "@/components/admin/analytics/KpiCard";
import { TicketsByStatusChart } from "@/components/admin/analytics/TicketsByStatusChart";
import { TicketsByPriorityChart } from "@/components/admin/analytics/TicketsByPriorityChart";
import { VolumeOverTimeChart } from "@/components/admin/analytics/VolumeOverTimeChart";
import { SLABreachesTable } from "@/components/admin/analytics/SLABreachesTable";
import { WorkerPerformanceTable } from "@/components/admin/analytics/WorkerPerformanceTable";

export const Route = createFileRoute("/admin/analytics/")({
  component: AnalyticsDashboardPage,
});

const ORG_ID = 1;
const EMPTY_FILTERS: AnalyticsFilters = {};

export default function AnalyticsDashboardPage() {
  const [filters, setFilters] = useState<AnalyticsFilters>(EMPTY_FILTERS);
  const [csvLoading, setCsvLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  // --- Queries ---
  const dashboardQuery = useQuery({
    queryKey: ["analytics", "dashboard", ORG_ID, filters],
    queryFn: () => getDashboard(ORG_ID, filters),
  });

  const breachesQuery = useQuery({
    queryKey: ["analytics", "breaches", ORG_ID, filters],
    queryFn: () => getSLABreaches(ORG_ID, filters),
  });

  const workersQuery = useQuery({
    queryKey: ["analytics", "workers", ORG_ID, filters],
    queryFn: () => getWorkerPerformance(ORG_ID, filters),
  });

  // Dados para os filtros — carregados uma vez, sem re-fetch por filtros
  const servicesQuery = useQuery({
    queryKey: ["organizationServices"],
    queryFn: ServicesCatalog,
  });

  const allWorkersQuery = useQuery({
    queryKey: ["workerProfiles", ORG_ID],
    queryFn: () => getAllWorkersWithSpecializations(ORG_ID),
  });

  // --- Export handlers ---
  const handleExportCSV = async () => {
    setCsvLoading(true);
    try {
      const blob = await exportCSV(ORG_ID, filters);
      triggerDownload(blob, `quickdesk_analytics_org${ORG_ID}.csv`);
      toast.success("CSV exported successfully.", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      });
    } catch {
      toast.error("Failed to export CSV. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      });
    } finally {
      setCsvLoading(false);
    }
  };

  const handleExportPDF = async () => {
    setPdfLoading(true);
    try {
      const blob = await exportPDF(ORG_ID, filters);
      triggerDownload(blob, `quickdesk_dashboard_org${ORG_ID}.pdf`);
      toast.success("PDF exported successfully.", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      });
    } catch {
      toast.error("Failed to export PDF. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      });
    } finally {
      setPdfLoading(false);
    }
  };

  // --- Loading state ---
  if (dashboardQuery.isLoading) {
    return (
      <div className="p-6 text-gray-500">Loading analytics dashboard…</div>
    );
  }

  // --- Error state ---
  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <div className="p-6 text-red-600">
        Failed to load analytics dashboard. Please try again later.
      </div>
    );
  }

  const dashboard = dashboardQuery.data;
  const breaches = breachesQuery.data ?? [];
  const workers = workersQuery.data ?? [];

  return (
    <div className="flex flex-col gap-6 p-6 w-full h-full overflow-auto">

      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            SLA compliance, ticket trends and operational performance metrics for your organization.
          </p>
        </div>
        <div className="flex gap-2 shrink-0 mt-3 sm:mt-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            disabled={csvLoading}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            {csvLoading ? "Exporting…" : "Export CSV"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            disabled={pdfLoading}
            className="gap-2"
          >
            <FileText className="h-4 w-4" />
            {pdfLoading ? "Exporting…" : "Export PDF"}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <AnalyticsFiltersPanel
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_FILTERS)}
        services={servicesQuery.data ?? []}
        workers={allWorkersQuery.data ?? []}
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          title="SLA Compliance Rate"
          value={
            dashboard.sla_compliance_rate !== null
              ? `${dashboard.sla_compliance_rate.toFixed(1)}%`
              : "N/A"
          }
          subtitle={
            dashboard.sla_compliance_rate === null
              ? "No SLA rules configured"
              : "Closed tickets within SLA targets"
          }
          icon={CheckCircle}
          variant={
            dashboard.sla_compliance_rate === null
              ? "blue"
              : dashboard.sla_compliance_rate >= 90
              ? "green"
              : dashboard.sla_compliance_rate >= 70
              ? "orange"
              : "red"
          }
        />
        <KpiCard
          title="Active SLA Breaches"
          value={dashboard.tickets_in_breach}
          subtitle="Tickets currently exceeding SLA targets"
          icon={AlertTriangle}
          variant={dashboard.tickets_in_breach === 0 ? "green" : "red"}
        />
        <KpiCard
          title="Avg First Response"
          value={
            dashboard.avg_first_response_hours !== null
              ? `${dashboard.avg_first_response_hours.toFixed(1)}h`
              : "—"
          }
          subtitle="Average time to first assignment"
          icon={Timer}
          variant="blue"
        />
        <KpiCard
          title="Avg Resolution Time"
          value={
            dashboard.avg_resolution_hours !== null
              ? `${dashboard.avg_resolution_hours.toFixed(1)}h`
              : "—"
          }
          subtitle="Average time from open to closed"
          icon={Clock}
          variant="purple"
        />
        <KpiCard
          title="Total Ratings"
          value={dashboard.satisfaction.total_ratings}
          subtitle="Customer satisfaction responses"
          icon={Star}
          variant="orange"
        />
        <KpiCard
          title="Avg Customer Rating"
          value={
            dashboard.satisfaction.average_rating !== null
              ? `${dashboard.satisfaction.average_rating.toFixed(1)} / 5`
              : "—"
          }
          subtitle="All-time average customer satisfaction"
          icon={BarChart2}
          variant={
            dashboard.satisfaction.average_rating === null
              ? "blue"
              : dashboard.satisfaction.average_rating >= 4
              ? "green"
              : dashboard.satisfaction.average_rating >= 3
              ? "orange"
              : "red"
          }
        />
      </div>

      {/* Charts row */}
      <div className="grid gap-4 xl:grid-cols-2">
        <TicketsByStatusChart data={dashboard.total_tickets_by_status} />
        <TicketsByPriorityChart data={dashboard.tickets_by_priority} />
      </div>

      {/* Volume over time — linha inteira */}
      <VolumeOverTimeChart data={dashboard.ticket_volume_over_time} />

      {/* Active breaches — só aparece se existirem */}
      {breaches.length > 0 && (
        <SLABreachesTable breaches={breaches} />
      )}

      {/* Worker performance */}
      <WorkerPerformanceTable workers={workers} />

    </div>
  );
}