import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'

import { getOrganizationRatingOverview, type TicketRatingOverviewFromAPI } from '@/Services/TicketRatingService'
import { RatingBreakdown } from '@/components/admin/ratings/RatingBreakdown'
import { RatingsList } from '@/components/admin/ratings/RatingsList'
import { RatingSummaryCard } from '@/components/admin/ratings/RatingSummaryCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export const Route = createFileRoute('/admin/ratings')({
  component: RouteComponent,
})

function RouteComponent() {
  const ORG_ID = 1
  const { data: overview, isLoading, isError } = useQuery<TicketRatingOverviewFromAPI>({
    queryKey: ["organizationRatingOverview", ORG_ID],
    queryFn: () => getOrganizationRatingOverview(ORG_ID),
  })

  if (isLoading) {
    return <div className="p-6 text-gray-700">Loading ratings overview…</div>
  }

  if (isError || !overview) {
    return (
      <div className="p-6 text-red-600">Failed to load rating overview. Please try again later.</div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-6 w-full h-full overflow-auto">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Service ratings</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Overview of your organization&apos;s service quality, with overall score, recent trends and a complete rating history.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <RatingSummaryCard
          title="Overall score"
          average={overview.average_rating}
          total={overview.total_ratings}
          subtitle="All-time organization ratings"
        />
        <RatingSummaryCard
          title="This month"
          average={overview.this_month_average}
          total={overview.this_month_total}
          subtitle="Ratings submitted in the current month"
          changeLabel={
            overview.this_month_average !== null && overview.average_rating !== null
              ? `${overview.this_month_average >= overview.average_rating ? "+" : ""}${(
                  overview.this_month_average - overview.average_rating
                ).toFixed(1)} vs overall`
              : undefined
          }
        />
        <RatingSummaryCard
          title="Last week"
          average={overview.last_week_average}
          total={overview.last_week_total}
          subtitle="Ratings submitted in the past 7 days"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
          <CardHeader className="px-6 py-5">
            <CardTitle className="text-base font-semibold">Star breakdown</CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-2">
            <RatingBreakdown breakdown={overview.ratings_by_star} total={overview.total_ratings} />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
          <CardHeader className="px-6 py-5">
            <CardTitle className="text-base font-semibold">Quick insights</CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-2">
            <div className="space-y-4">
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-gray-700">Most common rating</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">
                  {overview.ratings_by_star.length > 0
                    ? overview.ratings_by_star.reduce<import("@/Services/TicketRatingService").RatingBreakdownEntry>(
                      (best, entry) => (entry.count > best.count ? entry : best),
                      overview.ratings_by_star[0],
                    ).stars
                    : "—"}
                  /5
                </p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-gray-700">Last week</p>
                <p className="mt-2 text-lg font-semibold text-foreground">
                  {overview.last_week_total} ratings
                </p>
                <p className="text-sm text-gray-700">
                  {overview.last_week_average !== null
                    ? `${overview.last_week_average.toFixed(1)} average`
                    : "No ratings submitted last week."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold">All ratings</h2>
          <p className="text-sm text-gray-700">Review the full list of submitted ratings for your organization.</p>
        </div>
        <RatingsList ratings={overview.ratings} />
      </div>
    </div>
  )
}
