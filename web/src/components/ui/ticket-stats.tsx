import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Ticket, TrendingUp, CheckCircle, Clock } from "lucide-react"
import { getTicketsByWorkerId, type TicketFromAPI } from "@/Services/TicketService"
import { PieChart, Pie, Cell } from "recharts"
import useAuthStore from "@/Store/auth.store"
import { useNavigate } from "@tanstack/react-router"
import TicketStatusEnum from "@/enum/ticketStatusEnum"

function mapStatus(status: string): string {
  switch (status) {
    case TicketStatusEnum.OPEN:
      return "Open"
    case TicketStatusEnum.IN_PROGRESS:
      return "In Progress"
    case "SOLVED":
      return "Resolved"
    case TicketStatusEnum.CLOSED:
      return "Closed"
    default:
      return status
  }
}

export function TicketStats() {
  const [tickets, setTickets] = useState<TicketFromAPI[]>([])
  const [loading, setLoading] = useState(true)

  const { user } = useAuthStore()
  const WORKER_ID = user!.userId ?? "32f53ef0-32ce-48bb-89dc-b28d36812844"
  const navigate = useNavigate({ from: "/staff/" })

  useEffect(() => {
    const fetchTickets = async () => {
      setLoading(true)
      const all = await getTicketsByWorkerId(WORKER_ID)
      const mine = all.filter((t) => t.assignedTo === WORKER_ID)
      setTickets(mine)
      setLoading(false)
    }

    void fetchTickets()
  }, [])

  const totalTickets = tickets.length
  const inProgress = tickets.filter(
    (t) => t.ticketStatus === TicketStatusEnum.IN_PROGRESS
  ).length
  const resolved = tickets.filter(
    (t) => t.ticketStatus === TicketStatusEnum.CLOSED
  ).length

  const pieData = [
    { name: "Total", value: totalTickets, color: "#F97316" },
    { name: "Solved", value: resolved, color: "#6B7280" },
    { name: "In Progress", value: inProgress, color: "#10B981" },
  ]

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 bg-gray-200 rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Total Tickets */}
      <Card
        className="rounded-xl border border-gray-200 bg-gradient-to-br from-white to-orange-50/20 hover:shadow-lg hover:scale-[1.02] transition-all duration-300 overflow-hidden relative cursor-pointer"
        role="button"
        onClick={() =>
          navigate({
            to: "/staff/tickets",
            search: { status: "all" },
          })
        }
      >
        {/* Accent bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-400 to-orange-600" />
        
        <CardHeader>
          <div className="flex justify-between items-start">
            <CardTitle className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Total Tickets
            </CardTitle>
            <div className="p-2 bg-orange-100 rounded-lg">
              <Ticket className="h-5 w-5 text-orange-600" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-baseline gap-2">
            <p className="text-4xl font-bold text-gray-900">{totalTickets}</p>
            <TrendingUp className="h-4 w-4 text-green-500 mb-1" />
          </div>
          <p className="text-sm text-gray-700 mt-1">Service Requests</p>
        </CardContent>
      </Card>

      {/* In Progress */}
      <Card
        className="rounded-xl border border-gray-200 bg-gradient-to-br from-white to-orange-50/20 hover:shadow-lg hover:scale-[1.02] transition-all duration-300 overflow-hidden relative cursor-pointer"
        role="button"
        onClick={() =>
          navigate({
            to: "/staff/tickets",
            search: { status: TicketStatusEnum.IN_PROGRESS },
          })
        }
      >
        {/* Accent bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-green-400 to-emerald-500" />
        
        <CardHeader>
          <div className="flex justify-between items-start">
            <CardTitle className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              In Progress
            </CardTitle>
            <div className="p-2 bg-green-100 rounded-lg">
              <Clock className="h-5 w-5 text-green-600" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-baseline gap-2">
            <p className="text-4xl font-bold text-gray-900">{inProgress}</p>
            <span className="text-xs font-medium text-green-600 bg-green-100 px-2 py-0.5 rounded-full mb-1">
              Active
            </span>
          </div>
          <p className="text-sm text-gray-700 mt-1">Awaiting Resolution</p>
        </CardContent>
      </Card>

      {/* Solved / Closed */}
      <Card
        className="rounded-xl border border-gray-200 bg-gradient-to-br from-white to-gray-50 hover:shadow-lg hover:scale-[1.02] transition-all duration-300 overflow-hidden relative cursor-pointer"
        role="button"
        onClick={() =>
          navigate({
            to: "/staff/tickets",
            search: { status: TicketStatusEnum.CLOSED },
          })
        }
      >
        {/* Accent bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-gray-400 to-gray-600" />
        
        <CardHeader>
          <div className="flex justify-between items-start">
            <CardTitle className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Closed Tickets
            </CardTitle>
            <div className="p-2 bg-gray-100 rounded-lg">
              <CheckCircle className="h-5 w-5 text-gray-600" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-baseline gap-2">
            <p className="text-4xl font-bold text-gray-900">{resolved}</p>
            <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full mb-1">
              Done
            </span>
          </div>
          <p className="text-sm text-gray-700 mt-1">Completed</p>
        </CardContent>
      </Card>

      {/* Piechart */}
      <Card className="rounded-xl border border-gray-200 bg-gradient-to-br from-white to-gray-50 hover:shadow-lg hover:scale-[1.02] transition-all duration-300 overflow-hidden relative"> 
          {/* Accent bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 to-green-400" />
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                TICKETS OVERVIEW
              </CardTitle>
              <Ticket className="mr-2 h-6 w-6 text-gray-700" />
            </div>
          </CardHeader>

          {/* CONTENT WRAPPER — mantém altura estável */}
          <div className="flex items-center justify-between w-full h-[70px]">

            {/* PIECHART */}
            <div className="flex justify-center items-center w-[45%] pl-4 pb-2">
              <PieChart width={120} height={120}>
                <Pie
                  data={[
                    { name: "SOLVED", value: resolved },
                    { name: "IN PROGRESS", value: inProgress },
                  ]}
                  cx="50%"
                  cy="50%"
                  innerRadius={25}
                  outerRadius={55}
                  dataKey="value"
                >
                  <Cell fill="#8d8d8dff" />
                  <Cell fill="#27eb00ff" />
                </Pie>
                <text
                  x="50%"
                  y="45%"
                  textAnchor="middle"
                  className="fill-gray-500 text-[10px]"
                >
                  TOTAL
                </text>

                <text
                  x="50%"
                  y="60%"
                  textAnchor="middle"
                  className="fill-gray-800 text-sm font-bold"
                >
                  {totalTickets}
                </text>
              </PieChart>
            </div>

            {/* LEGEND — alinhada verticalmente ao gráfico */}
            <div className="flex flex-col gap-1 pl-7 text-sm text-gray-700 w-[55%]">

              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-gray-500"></span>
                CLOSED ({resolved})
              </div>

              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-green-400"></span>
                IN PROGRESS ({inProgress})
              </div>

            </div>

          </div>
      </Card>
    </div>
  )
}