import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TicketVolumePoint } from "@/Services/AnalyticsService";

interface VolumeOverTimeChartProps {
  data: TicketVolumePoint[];
}

export function VolumeOverTimeChart({ data }: VolumeOverTimeChartProps) {
  // Formatar a data para "DD/MM" para brevidade no eixo X
  const chartData = data.map((p) => ({
    ...p,
    label: p.date.slice(5).replace("-", "/"), // "YYYY-MM-DD" → "MM/DD"
  }));

  // Mostrar apenas até 10 labels no eixo X para evitar sobreposição
  const tickInterval = Math.max(0, Math.floor(chartData.length / 10) - 1);

  return (
    <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <CardHeader className="px-6 py-5">
        <CardTitle className="text-base font-semibold">Ticket Volume Over Time</CardTitle>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-0">
        {chartData.length === 0 ? (
          <p className="text-sm text-gray-400 py-8 text-center">No data for the selected filters.</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart
              data={chartData}
              margin={{ top: 4, right: 16, bottom: 4, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval={tickInterval}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                labelFormatter={(label) => `Date: ${label}`}
                formatter={(value: number) => [value, "Tickets"]}
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#2e6da4"
                strokeWidth={2}
                dot={chartData.length < 30}
                activeDot={{ r: 5 }}
                name="Tickets"
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}