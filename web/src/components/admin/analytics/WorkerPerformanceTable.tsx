import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { WorkerPerformance } from "@/Services/AnalyticsService";

interface WorkerPerformanceTableProps {
  workers: WorkerPerformance[];
}

function fmt(value: number | null, suffix: string): string {
  return value !== null ? `${value.toFixed(1)}${suffix}` : "—";
}

function complianceColor(rate: number | null): string {
  if (rate === null) return "text-gray-400";
  if (rate >= 90) return "text-green-600 font-semibold";
  if (rate >= 70) return "text-orange-500 font-semibold";
  return "text-red-600 font-semibold";
}

export function WorkerPerformanceTable({ workers }: WorkerPerformanceTableProps) {
  if (workers.length === 0) {
    return (
      <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <CardHeader className="px-6 py-5">
          <CardTitle className="text-base font-semibold">Worker Performance</CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-0">
          <p className="text-sm text-gray-400 text-center py-8">
            No worker activity in the selected period.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <CardHeader className="px-6 py-5">
        <CardTitle className="text-base font-semibold">Worker Performance</CardTitle>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                <th className="pb-3 pr-4 text-left font-medium">Worker</th>
                <th className="pb-3 pr-4 text-left font-medium">Assigned</th>
                <th className="pb-3 pr-4 text-left font-medium">Closed</th>
                <th className="pb-3 pr-4 text-left font-medium">Avg Resolution</th>
                <th className="pb-3 pr-4 text-left font-medium">Avg Rating</th>
                <th className="pb-3 text-left font-medium">SLA Compliance</th>
              </tr>
            </thead>
            <tbody>
              {workers.map((w) => (
                <tr
                  key={w.worker_id}
                  className="border-b border-gray-50 transition hover:bg-gray-50"
                >
                  <td className="py-3 pr-4 font-medium text-gray-800">
                    {w.worker_name}
                  </td>
                  <td className="py-3 pr-4 text-gray-600">{w.total_assigned}</td>
                  <td className="py-3 pr-4 text-gray-600">{w.tickets_closed}</td>
                  <td className="py-3 pr-4 text-gray-600">
                    {fmt(w.avg_resolution_hours, "h")}
                  </td>
                  <td className="py-3 pr-4 text-gray-600">
                    {fmt(w.avg_rating, "/5")}
                  </td>
                  <td className={`py-3 ${complianceColor(w.sla_compliance_rate)}`}>
                    {w.sla_compliance_rate !== null
                      ? `${w.sla_compliance_rate.toFixed(1)}%`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}