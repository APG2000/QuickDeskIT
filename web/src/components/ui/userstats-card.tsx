import React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { mockTickets } from "@/mock/ticketMock"
import { ArrowUpRight, ArrowDownRight } from "lucide-react"
import { ChartAreaIcon } from "@/components/ui-animated/ChartAreaIcon"
import { BookOpenTextIcon } from "@/components/ui-animated/BookOpenTextIcon"
import { ChartLineIcon } from "@/components/ui-animated/ChartLineIcon"
import { CheckCheckIcon } from "@/components/ui-animated/CheckCheckIcon"


// Utility: percent diff (simple mock calculation)
function percentDiff(current: number, previous: number) {
  if (previous === 0) return "+∞%"
  const diff = ((current - previous) / previous) * 100
  const sign = diff >= 0 ? "+" : ""
  return sign + diff.toFixed(1) + "%"
}

function useCountUp(end: number, duration = 1010) {
  const [value, setValue] = React.useState(0)

  React.useEffect(() => {
    let start = 0
    const startTime = performance.now()

    function animate(time: number) {
      const progress = Math.min((time - startTime) / duration, 1)
      const current = Math.floor(progress * end)
      setValue(current)

      if (progress < 1) {
        requestAnimationFrame(animate)
      }
    }

    requestAnimationFrame(animate)
  }, [end, duration])

  return value
}


export function UserTicketStats() {
  // Metrics for the user
  const totalCreated = mockTickets.length
  const resolvedTickets = mockTickets.filter((t) => t.closed_at !== null).length
  const openTickets = mockTickets.filter((t) => t.ticket_status === "Open").length
  const completionRate = ((resolvedTickets / totalCreated) * 100).toFixed(1)

  // Animated counts
  const animatedTotal = useCountUp(totalCreated)
  const animatedResolved = useCountUp(resolvedTickets)
  const animatedOpen = useCountUp(openTickets)
  const animatedRate = useCountUp(Number(completionRate))

  // Fake comparison (since no past data)
  const comparePrev = (n: number) => (n > totalCreated / 2 ? ArrowUpRight : ArrowDownRight)

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      
      {/* CARD: Tickets Criados */}
      <Card className="bg-linear-to-r from-orange-500 to-orange-300 border-neutral-300 text-white hover:scale-105 transition-transform hover:shadow-xl hover:shadow-orange-600/50">
        <CardHeader>
          <CardTitle>Total Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{animatedTotal}</div>
          <div className="flex items-center gap-2 text-sm mt-2 text-black">
            Trending this period
            <ChartAreaIcon size={20} className="text-black" />
          </div>
        </CardContent>
      </Card>

      {/* CARD: Resolvidos */}
      <Card className="bg-linear-to-r from-orange-500 to-orange-300 border-neutral-300 text-white hover:scale-105 transition-transform hover:shadow-xl hover:shadow-orange-600/50">
        <CardHeader>
          <CardTitle>Resolved Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{animatedResolved}</div>
          <div className="flex items-center gap-2 text-sm mt-2 text-black">
            Completed successfully
            <CheckCheckIcon size={20} className="text-black" />
          </div>
        </CardContent>
      </Card>

      {/* CARD: Pendentes */}
      <Card className="bg-linear-to-r from-orange-500 to-orange-300 border-neutral-300 text-white hover:scale-105 transition-transform hover:shadow-xl hover:shadow-orange-600/50">
        <CardHeader>
          <CardTitle>Open Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{animatedOpen}</div>
          <div className="flex items-center gap-2 text-sm mt-2 text-black">
            Waiting for resolution
            <BookOpenTextIcon size={20} className="text-black" />
          </div>
        </CardContent>
      </Card>

      {/* CARD: Taxa de Resolução */}
      <Card className="bg-linear-to-r from-orange-500 to-orange-300 border-neutral-300 text-white hover:scale-105 transition-transform hover:shadow-xl hover:shadow-orange-600/50">
        <CardHeader>
          <CardTitle>Completion Rate</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{animatedRate}%</div>
          <div className="flex items-center gap-2 text-sm mt-2 text-black">
            Performance overview
            <ChartLineIcon size={20} className="text-black" />
          </div>
        </CardContent>
      </Card>

    </div>
  )
}
