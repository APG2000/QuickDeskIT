import { apiClient } from "@/lib/api-client";

export interface AnalyticsFilters {
  date_from?: string;   // ISO 8601
  date_to?: string;     // ISO 8601
  worker_id?: string;   // UUID
  category_id?: number;
  service_id?: number;
  priority?: string;    // TicketPriorityEnum
}

export interface TicketVolumePoint {
  date: string;   // "YYYY-MM-DD"
  count: number;
}

export interface SatisfactionData {
  average_rating: number | null;
  total_ratings: number;
  ratings_by_star: { stars: number; count: number }[];
  this_month_average: number | null;
  this_month_total: number;
  last_week_average: number | null;
  last_week_total: number;
}

export interface DashboardData {
  organization_id: number;
  total_tickets_by_status: Record<string, number>;
  sla_compliance_rate: number | null;
  tickets_in_breach: number;
  avg_first_response_hours: number | null;
  avg_resolution_hours: number | null;
  ticket_volume_over_time: TicketVolumePoint[];
  tickets_by_priority: Record<string, number>;
  satisfaction: SatisfactionData;
}

export interface SLABreach {
  ticket_id: number;
  priority: string;
  status: string;
  created_at: string;
  assigned_worker_name: string | null;
  hours_overdue: number;
  breach_type: "FIRST_RESPONSE" | "RESOLUTION";
  sla_target_hours: number;
}

export interface WorkerPerformance {
  worker_id: string;
  worker_name: string;
  total_assigned: number;
  tickets_closed: number;
  avg_resolution_hours: number | null;
  avg_rating: number | null;
  sla_compliance_rate: number | null;
}



/** Converte AnalyticsFilters para query string, omitindo valores vazios. */
function buildQueryString(filters: AnalyticsFilters): string {
  const params = new URLSearchParams();

  if (filters.date_from)   params.set("date_from",   filters.date_from);
  if (filters.date_to)     params.set("date_to",     filters.date_to);
  if (filters.worker_id)   params.set("worker_id",   filters.worker_id);
  if (filters.category_id) params.set("category_id", String(filters.category_id));
  if (filters.service_id)  params.set("service_id",  String(filters.service_id));
  if (filters.priority)    params.set("priority",    filters.priority);

  const qs = params.toString();
  return qs ? `?${qs}` : "";
}


export const getDashboard = async (
  orgId: number,
  filters: AnalyticsFilters = {},
): Promise<DashboardData> => {
  try {
    const qs = buildQueryString(filters);
    return await apiClient.get(`/analytics/organization/${orgId}/dashboard${qs}`);
  } catch (error) {
    console.error("Error fetching analytics dashboard:", error);
    throw error;
  }
};

export const getSLABreaches = async (
  orgId: number,
  filters: AnalyticsFilters = {},
): Promise<SLABreach[]> => {
  try {
    const qs = buildQueryString(filters);
    return await apiClient.get(`/analytics/organization/${orgId}/sla-breaches${qs}`);
  } catch (error) {
    console.error("Error fetching SLA breaches:", error);
    throw error;
  }
};

export const getWorkerPerformance = async (
  orgId: number,
  filters: AnalyticsFilters = {},
): Promise<WorkerPerformance[]> => {
  try {
    const qs = buildQueryString(filters);
    return await apiClient.get(
      `/analytics/organization/${orgId}/worker-performance${qs}`,
    );
  } catch (error) {
    console.error("Error fetching worker performance:", error);
    throw error;
  }
};

export const exportCSV = async (
  orgId: number,
  filters: AnalyticsFilters = {},
): Promise<Blob> => {
  try {
    const qs = buildQueryString(filters);
    const text: string = await apiClient.get(
      `/analytics/organization/${orgId}/export/csv${qs}`,
    );
    return new Blob([text], { type: "text/csv;charset=utf-8;" });
  } catch (error) {
    console.error("Error exporting CSV:", error);
    throw error;
  }
};

export const exportPDF = async (
  orgId: number,
  filters: AnalyticsFilters = {},
): Promise<Blob> => {
  try {
    const qs = buildQueryString(filters);
    // apiClient devolve application/octet-stream como Blob
    return await apiClient.get(
      `/analytics/organization/${orgId}/export/pdf${qs}`,
    );
  } catch (error) {
    console.error("Error exporting PDF:", error);
    throw error;
  }
};


export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}