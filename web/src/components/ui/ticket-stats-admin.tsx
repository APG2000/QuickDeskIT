import { useEffect, useState } from "react"
import {
  Activity,
  AlertTriangle,
  Ticket as TicketIcon,
  Users,
  TrendingUp,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getAllTickets, type TicketFromAPI } from "@/Services/TicketService"
import { getUsersByOrgId } from "@/Services/UserServices"
import type { UserResponse } from "@/types/types"
import { Link } from "@tanstack/react-router"

function mapStatus(status: string): string {
  switch (status) {
    case "OPEN":
      return "Open"
    case "IN_PROGRESS":
      return "In Progress"
    case "SOLVED":
      return "Solved"
    case "CLOSED":
      return "Closed"
    default:
      return status
  }
}

export function TicketStatsAdmin() {
  const [tickets, setTickets] = useState<TicketFromAPI[]>([])
  const [users, setUsers] = useState<UserResponse[]>([])
  const [loadingTickets, setLoadingTickets] = useState(true)
  const [loadingUsers, setLoadingUsers] = useState(true)

  useEffect(() => {
    const fetchTickets = async () => {
      try {
        setLoadingTickets(true)
        const allTickets = await getAllTickets(1)
        setTickets(allTickets)
      } finally {
        setLoadingTickets(false)
      }
    }

    void fetchTickets()
  }, [])

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoadingUsers(true)
        const allUsers = await getUsersByOrgId(1)
        setUsers(allUsers)
      } finally {
        setLoadingUsers(false)
      }
    }

    void fetchUsers()
  }, [])

  const loading = loadingTickets || loadingUsers

  /* =========================
     MÉTRICAS (ADMIN)
     ========================= */

  // IN PROGRESS tickets
    const inProgressTickets = tickets.filter(
      (t) => t.ticketStatus === "IN_PROGRESS"
    ).length

  // UNASSIGNED
  const unassigned = tickets.filter(
    (t) => !t.assignedTo
  ).length

  // HIGH PRIORITY
  const highPriority = tickets.filter(
    (t) => t.ticketPriority === "CRITICAL"
  ).length

  const activeUsers = users.filter((u) => u.enabled && u.role == "USER").length
  const activeWorkers = users.filter((u) => u.enabled && u.role == "ORG_WORKER").length

  /* =========================
     LOADING STATE
     ========================= */

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-xl bg-gray-200"
          />
        ))}
      </div>
    )
  }

  /* =========================
     UI
     ========================= */

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
      {/* IN PROGRESS */}
      <Link
        to="/admin/tickets"
        search={{ quickFilter: "in_progress" }}
      >
        <Card className="relative overflow-hidden rounded-xl border border-gray-200 bg-gradient-to-br from-white to-blue-50/30 hover:shadow-lg transition">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-400 to-blue-600" />

          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-gray-700">
                Tickets in Progress
              </CardTitle>
              <div className="p-2 bg-blue-100 rounded-lg">
                <TicketIcon className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            <div className="flex items-baseline gap-2">
              <p className="text-4xl font-bold text-gray-900">
                {inProgressTickets}
              </p>
              <TrendingUp className="h-4 w-4 text-blue-500 mb-1" />
            </div>
            <p className="text-sm text-gray-600 mt-1">In progress</p>
          </CardContent>
        </Card>
      </Link>

      {/* UNASSIGNED */}
      <Link
        to="/admin/tickets"
        search={{ quickFilter: "unassigned" }}
      >
        <Card className="relative overflow-hidden rounded-xl border border-gray-200 bg-gradient-to-br from-white to-yellow-50/30 hover:shadow-lg transition">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-yellow-400 to-amber-500" />

          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-gray-700">
                Unassigned
              </CardTitle>
              <div className="p-2 bg-yellow-100 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-yellow-600" />
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            <p className="text-4xl font-bold text-gray-900">
              {unassigned}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Waiting for assignee
            </p>
          </CardContent>
        </Card>
      </Link>

      {/* HIGH PRIORITY */}
      <Link
        to="/admin/tickets"
        search={{ quickFilter: "critical" }}
      >
        <Card className="relative overflow-hidden rounded-xl border border-gray-200 bg-gradient-to-br from-white to-red-50/30 hover:shadow-lg transition">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-400 to-red-600" />

          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-gray-700">
                Critical Priority
              </CardTitle>
              <div className="p-2 bg-red-100 rounded-lg">
                <Activity className="h-5 w-5 text-red-600" />
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            <p className="text-4xl font-bold text-gray-900">
              {highPriority}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Urgent attention
            </p>
          </CardContent>
        </Card>
      </Link>

      <Link
        to="/admin/organization/users"
      >
        {/* ACTIVE USERS */}
        <Card className="relative overflow-hidden rounded-xl border border-gray-200 bg-gradient-to-br from-white to-orange-50/30 hover:shadow-lg transition">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-400 to-orange-600" />

          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-gray-700">
                Active Users
              </CardTitle>
              <div className="p-2 bg-orange-100 rounded-lg">
                <Users className="h-5 w-5 text-orange-600" />
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            <p className="text-4xl font-bold text-gray-900">
              {activeUsers}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Enabled users
            </p>
          </CardContent>
        </Card>
      </Link>

      {/* ACTIVE WORKERS */}
      <Link
        to="/admin/organization/workers"
      >
        <Card className="relative overflow-hidden rounded-xl border border-gray-200 bg-gradient-to-br from-white to-orange-50/30 hover:shadow-lg transition">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-400 to-orange-600" />

          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-gray-700">
                Active Workers
              </CardTitle>
              <div className="p-2 bg-orange-100 rounded-lg">
                <Users className="h-5 w-5 text-orange-600" />
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            <p className="text-4xl font-bold text-gray-900">
              {activeWorkers}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Enabled workers
            </p>
          </CardContent>
        </Card>
      </Link>
    </div>
  )
}
