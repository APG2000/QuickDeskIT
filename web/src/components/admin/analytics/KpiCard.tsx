import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  variant?: "blue" | "green" | "red" | "orange" | "purple";
}

const variantStyles: Record<string, string> = {
  blue:   "text-blue-600 bg-blue-50",
  green:  "text-green-600 bg-green-50",
  red:    "text-red-600 bg-red-50",
  orange: "text-orange-600 bg-orange-50",
  purple: "text-purple-600 bg-purple-50",
};

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = "blue",
}: KpiCardProps) {
  return (
    <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between px-6 py-5 pb-2">
        <CardTitle className="text-sm font-semibold uppercase tracking-[0.2em] text-gray-500">
          {title}
        </CardTitle>
        <span className={`rounded-xl p-2 ${variantStyles[variant]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-2">
        <div className="text-3xl font-bold text-foreground">{value}</div>
        {subtitle && (
          <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}