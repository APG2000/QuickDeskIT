import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { StarRating } from "@/components/StarRating"

type RatingSummaryCardProps = {
  title: string
  average: number | null
  total: number
  subtitle: string
  changeLabel?: string
}

export function RatingSummaryCard({
  title,
  average,
  total,
  subtitle,
  changeLabel,
}: RatingSummaryCardProps) {
  return (
    <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <CardHeader className="px-6 py-5">
        <CardTitle className="text-sm font-semibold uppercase tracking-[0.2em] text-gray-500">
          {title}
        </CardTitle>
        {changeLabel ? (
          <CardDescription className="mt-1 text-xs text-success-600">
            {changeLabel}
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-2">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="text-4xl font-semibold text-foreground">
              {average !== null ? average.toFixed(1) : "—"}
            </div>
            <div className="flex-1">
              <StarRating rating={average ?? 0} total={total} />
            </div>
          </div>

          <div className="grid gap-2 text-sm text-gray-600">
            <div className="flex items-center justify-between">
              <span className="font-medium">Ratings:<span className="px-1 font-semibold text-foreground">{total}</span> </span>
            </div>
            <p className="text-xs font-bold text-gray-600">{subtitle}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
