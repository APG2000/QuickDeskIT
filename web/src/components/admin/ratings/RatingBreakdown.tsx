import { type RatingBreakdownEntry } from "@/Services/TicketRatingService"

type RatingBreakdownProps = {
  breakdown: RatingBreakdownEntry[]
  total: number
}

export function RatingBreakdown({ breakdown, total }: RatingBreakdownProps) {
  return (
    <div className="space-y-3">
      {[...breakdown].reverse().map((entry) => {
        const percent = total > 0 ? Math.round((entry.count / total) * 100) : 0
        return (
          <div key={entry.stars} className="grid grid-cols-[minmax(20px,0.1fr)_0.9fr_auto] items-center gap-3">
            <div className="text-sm font-medium text-foreground">{entry.stars} star{entry.stars !== 1 ? "s" : ""}</div>
            <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-400"
                style={{ width: `${percent}%` }}
              />
            </div>
            <div className="text-sm text-gray-500 tabular-nums">
              {percent}% ({entry.count})
            </div>
          </div>
        )
      })}
    </div>
  )
}
