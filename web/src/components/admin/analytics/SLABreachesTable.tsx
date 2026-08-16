import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SLABreach } from "@/Services/AnalyticsService";

const PRIORITY_BADGE: Record<string, string> = {
  LOW:      "bg-green-100 text-green-700",
  MEDIUM:   "bg-blue-100 text-blue-700",
  HIGH:     "bg-orange-100 text-orange-700",
  CRITICAL: "bg-red-100 text-red-700",
};

const BREACH_BADGE: Record<string, string> = {
  RESOLUTION:     "bg-red-100 text-red-700",
  FIRST_RESPONSE: "bg-orange-100 text-orange-700",
};

interface SLABreachesTableProps {
  breaches: SLABreach[];
}

export function SLABreachesTable({ breaches }: SLABreachesTableProps) {
  if (breaches.length === 0) return null;

  return (
    <Card className="rounded-2xl border border-red-200 bg-white shadow-sm">
      <CardHeader className="px-6 py-5">
        <CardTitle className="flex items-center gap-2 text-base font-semibold text-red-700">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
            {breaches.length}
          </span>
          Active SLA Breaches
        </CardTitle>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                <th className="pb-3 pr-4 text-left font-medium">Ticket</th>
                <th className="pb-3 pr-4 text-left font-medium">Priority</th>
                <th className="pb-3 pr-4 text-left font-medium">Status</th>
                <th className="pb-3 pr-4 text-left font-medium">Breach Type</th>
                <th className="pb-3 pr-4 text-left font-medium">Assigned To</th>
                <th className="pb-3 pr-4 text-left font-medium">SLA Target</th>
                <th className="pb-3 text-left font-medium text-red-600">Hours Overdue</th>
              </tr>
            </thead>
            <tbody>
              {breaches.map((b) => (
                <tr
                  key={b.ticket_id}
                  className="border-b border-gray-50 transition hover:bg-red-50"
                >
                  <td className="py-3 pr-4 font-medium text-gray-800">
                    #{b.ticket_id}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        PRIORITY_BADGE[b.priority] ?? "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {b.priority}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-gray-600">{b.status}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        BREACH_BADGE[b.breach_type] ?? "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {b.breach_type === "FIRST_RESPONSE" ? "First Response" : "Resolution"}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-gray-600">
                    {b.assigned_worker_name ?? <span className="text-gray-400">Unassigned</span>}
                  </td>
                  <td className="py-3 pr-4 text-gray-600">
                    {b.sla_target_hours}h
                  </td>
                  <td className="py-3 font-semibold text-red-600">
                    +{b.hours_overdue.toFixed(1)}h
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