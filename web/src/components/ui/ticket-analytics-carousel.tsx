import React, { useEffect, useState } from "react"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts"

import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card"
import { getTicketsByWorkerId, type TicketFromAPI } from "@/Services/TicketService"

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function toDate(d?: string | null) {
  if (!d) return null
  const x = new Date(d)
  return isNaN(x.getTime()) ? null : x
}

function format(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function buildTicketActivity(tickets: TicketFromAPI[]) {
  const dates = tickets
    .map((t) => toDate(t.createdAt))
    .filter((d): d is Date => d !== null)

  if (!dates.length) return [{ date: "N/A", tickets: 0 }]

  const min = new Date(Math.min(...dates.map((d) => d.getTime())))
  const max = new Date(Math.max(...dates.map((d) => d.getTime())))
  const days: Date[] = []
  const cur = new Date(min)

  while (cur <= max) {
    days.push(new Date(cur))
    cur.setDate(cur.getDate() + 1)
  }

  return days.map((d) => {
    const count = tickets.filter((t) => {
      const c = toDate(t.createdAt)
      return c && c.toDateString() === d.toDateString()
    }).length

    return { date: format(d), tickets: count }
  })
}

function buildResolutionTime(tickets: TicketFromAPI[]) {
  const resolved = tickets.filter((t) => t.closedAt)

  if (!resolved.length) return [{ name: "Avg Hours", hours: 0 }]

  const hours = resolved.map((t) => {
    const created = toDate(t.createdAt)
    const closed = toDate(t.closedAt)
    if (!created || !closed) return 0
    return Math.round((closed.getTime() - created.getTime()) / 36e5)
  })

  const avg = hours.reduce((a, b) => a + b, 0) / hours.length
  return [{ name: "Avg Hours", hours: Math.round(avg) }]
}

function buildStatusBreakdown(tickets: TicketFromAPI[]) {
  const grouped = tickets.reduce(
    (acc, t) => {
      const status = t.ticketStatus ?? "Unknown"
      acc[status] = (acc[status] ?? 0) + 1
      return acc
    },
    {} as Record<string, number>
  )

  return Object.entries(grouped).map(([status, value]) => ({
    name: status,
    value,
  }))
}

const COLORS = ["#ff7300", "#ff9f40", "#ffa864", "#ffc48b"]

// -----------------------------------------------------------------------------
// Main Component
// -----------------------------------------------------------------------------

export function TicketAnalyticsCarousel() {
  const WORKER_ID = "80765a8b-3abc-4265-a1e8-4a705464f118"

  const [tickets, setTickets] = useState<TicketFromAPI[]>([])
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const load = async () => {
      const all = await getTicketsByWorkerId(WORKER_ID)
      const mine = all.filter((t) => t.assignedTo === WORKER_ID)
      setTickets(mine)
    }
    void load()
  }, [])

  const slides = [
    {
      title: "Ticket Activity",
      chart: (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={buildTicketActivity(tickets)}>
            <defs>
              <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff7300" stopOpacity={0.7} />
                <stop offset="100%" stopColor="#ff7300" stopOpacity={0.2} />
              </linearGradient>
            </defs>

            <XAxis dataKey="date" stroke="#333" />
            <YAxis stroke="#333" />
            <Tooltip />
            <Area type="monotone" dataKey="tickets" stroke="#533012ff" fill="url(#grad)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      ),
    },
    {
      title: "Avg. Resolution Time",
      chart: (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={buildResolutionTime(tickets)}>
            <XAxis dataKey="name" stroke="#333" />
            <YAxis stroke="#333" />
            <Tooltip />
            <Bar dataKey="hours" fill="#ff7300" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      ),
    },
    {
      title: "Ticket Status Breakdown",
      chart: (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip />
            <Pie
              data={buildStatusBreakdown(tickets)}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={100}
              label
            >
              {buildStatusBreakdown(tickets).map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      ),
    },
  ]

  // ---------------------------------------------------------------------------
  // AUTO-PLAY (5s rotation)
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length)
    }, 5000)

    return () => clearInterval(interval)
  }, [slides.length])

  // ---------------------------------------------------------------------------
  // RENDER
  // ---------------------------------------------------------------------------

  return (
    <Card className="mt-10 p-4 shadow-lg rounded-xl bg-white border border-neutral-300">
      {/* HEADER */}
      <CardHeader>
        <CardTitle className="text-xl font-semibold text-black text-center">
          {slides[index].title}
        </CardTitle>
      </CardHeader>

      {/* CHART */}
      <CardContent className="h-[350px]">{slides[index].chart}</CardContent>

      {/* DOT INDICATORS */}
      <div className="flex justify-center mt-4 gap-2">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setIndex(i)}
            className={`rounded-full transition-all duration-300 ${
              index === i
                ? "bg-orange-500 w-6 h-2"
                : "bg-gray-400 w-2 h-2 hover:bg-gray-500"
            }`}
          />
        ))}
      </div>
    </Card>
  )
}
