import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const PRIORITY_COLORS: Record<string, string> = {
  LOW:      "#27ae60",
  MEDIUM:   "#2e6da4",
  HIGH:     "#e67e22",
  CRITICAL: "#c0392b",
};

interface TicketsByPriorityChartProps {
  data: Record<string, number>;
}

export function TicketsByPriorityChart({ data }: TicketsByPriorityChartProps) {
  const chartData = Object.entries(data)
    .filter(([, count]) => count > 0)
    .map(([priority, count]) => ({ name: priority, value: count }));

  const total = chartData.reduce((sum, d) => sum + d.value, 0);

  return (
    <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <CardHeader className="px-6 py-5">
        <CardTitle className="text-base font-semibold">Tickets by Priority</CardTitle>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-0">
        {chartData.length === 0 || total === 0 ? (
          <p className="text-sm text-gray-400 py-8 text-center">No data for the selected filters.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                innerRadius={40}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={PRIORITY_COLORS[entry.name] ?? "#94a3b8"}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                formatter={(value: number, name: string) => [
                  `${value} (${((value / total) * 100).toFixed(1)}%)`,
                  name,
                ]}
              />
              <Legend
                iconType="circle"
                iconSize={10}
                wrapperStyle={{ fontSize: "12px" }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}