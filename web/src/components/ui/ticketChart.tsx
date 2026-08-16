import React, { useEffect, useState } from "react"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { getTicketsByWorkerId, type TicketFromAPI } from "@/Services/TicketService"

// ---------------------------------------------
// Utils locais (depois podemos extrair para utils/date.ts)
// ---------------------------------------------

function parseISODate(dateString?: string | null) {
  if (!dateString) return null
  const d = new Date(dateString)
  return isNaN(d.getTime()) ? null : d
}

function formatDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function getDaysBetween(start: Date, end: Date) {
  const days: Date[] = []
  let cur = new Date(start)

  while (cur <= end) {
    days.push(new Date(cur))
    cur.setDate(cur.getDate() + 1)
  }

  return days
}

// ---------------------------------------------
// Lógica de agregação com base nos tickets reais
// ---------------------------------------------

function aggregateTickets(tickets: TicketFromAPI[], range: "90" | "30" | "7") {
  const dates = tickets
    .map((t) => parseISODate(t.createdAt))
    .filter((d): d is Date => d !== null)

  if (dates.length === 0) {
    const today = new Date()
    return [{ date: formatDate(today), tickets: 0 }]
  }

  const min = new Date(Math.min(...dates.map((d) => d.getTime())))
  const max = new Date(Math.max(...dates.map((d) => d.getTime())))
  let start = new Date(max)

  const subtract = range === "90" ? 90 : range === "30" ? 30 : 7
  start.setDate(start.getDate() - subtract)
  if (start < min) start = min

  const days = getDaysBetween(start, max)

  return days.map((day) => {
    const dayStr = day.toISOString().split("T")[0]

    const count = tickets.filter((t) => {
      const ticketDate = parseISODate(t.createdAt)
      if (!ticketDate) return false
      return ticketDate.toISOString().split("T")[0] === dayStr
    }).length

    return {
      date: formatDate(day),
      tickets: count,
    }
  })
}

// ---------------------------------------------
// Componente principal
// ---------------------------------------------

export function UserTicketChart() {
  const [range, setRange] = useState<"90" | "30" | "7">("90")
  const [tickets, setTickets] = useState<TicketFromAPI[]>([])

  // Simulação de worker autenticado
  const WORKER_ID = "90fb50b8-2dc6-46d5-9134-504a8680d276"

  useEffect(() => {
    const fetch = async () => {
      const all = await getTicketsByWorkerId(WORKER_ID)
      const mine = all.filter((t) => t.assignedTo === WORKER_ID)
      setTickets(mine)
    }

    void fetch()
  }, [])

  const data = aggregateTickets(tickets, range)

  return (
    <Card className="bg-gray-50 border-neutral-300 text-white mt-8 rounded-xl shadow-lg">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-black">
              My Ticket Activity
            </CardTitle>
            <p className="text-sm font-bold text-neutral-800">
              Tickets created over time
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={() => setRange("90")}
              className={`px-3 py-1 rounded-md ${
                range === "90"
                  ? "bg-orange-600 text-white"
                  : "bg-orange-500 text-neutral-300"
              }`}
            >
              Last 3 months
            </Button>

            <Button
              onClick={() => setRange("30")}
              className={`px-3 py-1 rounded-md ${
                range === "30"
                  ? "bg-orange-600 text-white"
                  : "bg-orange-500 text-neutral-300"
              }`}
            >
              Last 30 days
            </Button>

            <Button
              onClick={() => setRange("7")}
              className={`px-3 py-1 rounded-md ${
                range === "7"
                  ? "bg-orange-600 text-white"
                  : "bg-orange-500 text-neutral-300"
              }`}
            >
              Last 7 days
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: 10, right: 20 }}>
            <defs>
              <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#d64400ff" stopOpacity={0.6} />
                <stop offset="95%" stopColor="#d64400ff" stopOpacity={0.5} />
              </linearGradient>
            </defs>

            <XAxis dataKey="date" tick={{ fill: "#000", fontSize: 12 }} />
            <YAxis tick={{ fill: "#000", fontSize: 12 }} />

            <Tooltip
              wrapperStyle={{ outline: "none" }}
              contentStyle={{
                background: "#161616",
                border: "1px solid #333",
                borderRadius: "8px",
                color: "#fff",
              }}
            />

            <Area
              type="monotone"
              dataKey="tickets"
              stroke="#d64400ff"
              opacity={0.5}
              strokeWidth={2}
              fill="url(#chartGradient)"
              dot={false}
              activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
