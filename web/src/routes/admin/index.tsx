import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  AlertTriangle,
  ArrowRight,
  BarChart2,
  CheckCircle2,
  Clock,
  Flame,
  HardHat,
  LayoutDashboard,
  Settings2,
  ShieldAlert,
  Ticket as TicketIcon,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { fetchAdminTickets } from "@/Services/UserServices"
import { getUsersByOrgId } from "@/Services/UserServices"
import { getAllWorkersWithSpecializations } from "@/Services/WorkerSpecializationService"
import { getOrganizationRatingOverview } from "@/Services/TicketRatingService"
import type { TicketFromAPI } from "@/Services/TicketService"
import { toPascalCase } from "@/utils/camelCase"
import { getStatusConfig, getPriorityConfig } from "@/consts/ticketColorsConfig"

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ORG_ID = 1
const ACTIVE_STATUSES = ["OPEN", "IN_PROGRESS", "REOPENED"]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return "—"
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  if (days > 0) return `${days}d ago`
  if (hours > 0) return `${hours}h ago`
  if (minutes > 0) return `${minutes}m ago`
  return "just now"
}

function formatDate(iso?: string | null) {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString()
}

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export const Route = createFileRoute("/admin/")({
  component: OrgAdminDashboardPage,
})

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
  to,
  quickFilter,
  urgent,
}: {
  label: string
  value: number | string
  sub: string
  icon: React.ElementType
  color: "blue" | "amber" | "red" | "green" | "orange" | "purple"
  to?: string
  quickFilter?: "all" | "in_progress" | "unassigned" | "critical"
  urgent?: boolean
}) {
  const palette = {
    blue:   { bg: "from-blue-50",   accent: "bg-blue-100",   icon: "text-blue-600",   bar: "from-blue-400 to-blue-600" },
    amber:  { bg: "from-amber-50",  accent: "bg-amber-100",  icon: "text-amber-600",  bar: "from-amber-400 to-amber-500" },
    red:    { bg: "from-red-50",    accent: "bg-red-100",    icon: "text-red-600",    bar: "from-red-400 to-red-600" },
    green:  { bg: "from-green-50",  accent: "bg-green-100",  icon: "text-green-600",  bar: "from-green-400 to-green-600" },
    orange: { bg: "from-orange-50", accent: "bg-orange-100", icon: "text-orange-600", bar: "from-orange-400 to-orange-600" },
    purple: { bg: "from-purple-50", accent: "bg-purple-100", icon: "text-purple-600", bar: "from-purple-400 to-purple-600" },
  }
  const p = palette[color]

  const inner = (
    <Card className={`relative overflow-hidden rounded-2xl border border-gray-200 bg-gradient-to-br from-white ${p.bg}/40 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${urgent && Number(value) > 0 ? "ring-2 ring-red-400 ring-offset-1" : ""}`}>
      <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${p.bar}`} />
      <CardHeader className="pb-2 pt-5">
        <div className="flex items-start justify-between">
          <CardTitle className="text-xs font-semibold uppercase tracking-widest text-gray-500">
            {label}
          </CardTitle>
          <div className={`rounded-xl p-2 ${p.accent}`}>
            <Icon className={`h-4 w-4 ${p.icon}`} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="pb-5">
        <div className="flex items-baseline gap-2">
          <span className={`text-4xl font-bold tracking-tight ${urgent && Number(value) > 0 ? "text-red-600" : "text-gray-900"}`}>
            {value}
          </span>
          {urgent && Number(value) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
              <ShieldAlert className="h-3 w-3" /> Action needed
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-500">{sub}</p>
      </CardContent>
    </Card>
  )

  return to
    ? quickFilter
      ? <Link to={to} search={{ quickFilter }}>{inner}</Link>
      : <Link to={to}>{inner}</Link>
    : inner
}

function SectionHeader({ title, icon: Icon, action }: { title: string; icon: React.ElementType; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-gray-500" />
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wider">{title}</h2>
      </div>
      {action}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

function OrgAdminDashboardPage() {
  const navigate = useNavigate()

  const ticketsQuery = useQuery({
    queryKey: ["adminTickets", ORG_ID],
    queryFn: () => fetchAdminTickets(ORG_ID),
  })

  const usersQuery = useQuery({
    queryKey: ["organizationUsers", ORG_ID],
    queryFn: () => getUsersByOrgId(ORG_ID),
  })

  const workersQuery = useQuery({
    queryKey: ["workerProfiles", ORG_ID],
    queryFn: () => getAllWorkersWithSpecializations(ORG_ID),
  })

  const ratingsQuery = useQuery({
    queryKey: ["organizationRatingOverview", ORG_ID],
    queryFn: () => getOrganizationRatingOverview(ORG_ID),
  })

  const tickets = ticketsQuery.data ?? []
  const users = usersQuery.data ?? []
  const workers = workersQuery.data ?? []

  // ---------------------------------------------------------------------------
  // Derived metrics
  // ---------------------------------------------------------------------------

  const metrics = useMemo(() => {
    const active = tickets.filter((t) => ACTIVE_STATUSES.includes(t.ticketStatus))
    const inProgress = tickets.filter((t) => t.ticketStatus === "IN_PROGRESS").length
    const open = tickets.filter((t) => t.ticketStatus === "OPEN").length
    const reopened = tickets.filter((t) => t.ticketStatus === "REOPENED").length
    const unassigned = active.filter((t) => !t.assignedTo).length
    const critical = active.filter((t) => t.ticketPriority === "CRITICAL").length
    const high = active.filter((t) => t.ticketPriority === "HIGH").length
    const closed = tickets.filter((t) => t.ticketStatus === "CLOSED").length
    const closedThisWeek = tickets.filter((t) => {
      if (t.ticketStatus !== "CLOSED" || !t.closedAt) return false
      return Date.now() - new Date(t.closedAt).getTime() < 7 * 24 * 3600 * 1000
    }).length
    const activeUsers = users.filter((u) => u.enabled && u.role === "USER").length
    const activeWorkers = users.filter((u) => u.enabled && u.role === "ORG_WORKER").length
    return { active: active.length, inProgress, open, reopened, unassigned, critical, high, closed, closedThisWeek, activeUsers, activeWorkers }
  }, [tickets, users])

  // Tickets needing attention — active only, HIGH or CRITICAL or unassigned
  const attentionTickets = useMemo(() =>
    tickets
      .filter((t) =>
        ACTIVE_STATUSES.includes(t.ticketStatus) &&
        (t.ticketPriority === "CRITICAL" || t.ticketPriority === "HIGH" || !t.assignedTo)
      )
      .sort((a, b) => {
        const priorityOrder: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
        return (priorityOrder[a.ticketPriority] ?? 4) - (priorityOrder[b.ticketPriority] ?? 4)
      })
      .slice(0, 6),
    [tickets]
  )

  // Recent closed tickets
  const recentlyClosed = useMemo(() =>
    tickets
      .filter((t) => t.ticketStatus === "CLOSED" && t.closedAt)
      .sort((a, b) => new Date(b.closedAt!).getTime() - new Date(a.closedAt!).getTime())
      .slice(0, 4),
    [tickets]
  )

  // Worker workload
  const workerWorkload = useMemo(() =>
    workers
      .map((w) => {
        const assigned = tickets.filter(
          (t) => t.assignedTo === w.profile.workerID && ACTIVE_STATUSES.includes(t.ticketStatus)
        )
        const max = w.profile.maxWorkload ?? 20
        const pct = Math.min(Math.round((assigned.length / max) * 100), 100)
        return { id: w.profile.workerID, name: w.profile.workerName, count: assigned.length, max, pct }
      })
      .sort((a, b) => b.pct - a.pct),
    [workers, tickets]
  )

  const isLoading = ticketsQuery.isLoading || usersQuery.isLoading

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-orange-500 border-r-transparent" />
          <p className="mt-4 text-sm font-medium text-gray-500">Loading dashboard…</p>
        </div>
      </div>
    )
  }

  const avgRating = ratingsQuery.data?.average_rating

  return (
    <div className="flex flex-col gap-8 p-6 max-w-screen-2xl mx-auto">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <LayoutDashboard className="h-5 w-5 text-orange-500" />
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Organization Dashboard</h1>
          </div>
          <p className="text-sm text-gray-500">
            Real-time overview of tickets, team workload and service performance.
          </p>
        </div>
        <div className="flex items-center gap-2 mt-3 sm:mt-0">
          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link to="/admin/analytics">
              <BarChart2 className="h-4 w-4" />
              Full Analytics
            </Link>
          </Button>
          <Button asChild size="sm" className="gap-2 bg-orange-600 hover:bg-orange-700 text-white">
            <Link to="/admin/tickets">
              <TicketIcon className="h-4 w-4" />
              All Tickets
            </Link>
          </Button>
        </div>
      </div>

      {/* ── KPI Row ─────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <StatCard label="Active Tickets"   value={metrics.active}           sub={`${metrics.open} open · ${metrics.inProgress} in progress`} icon={TicketIcon}    color="blue"   to="/admin/tickets"               quickFilter="in_progress" />
        <StatCard label="Unassigned"       value={metrics.unassigned}       sub="Waiting for assignment"                                    icon={AlertTriangle} color="amber"  to="/admin/tickets"               quickFilter="unassigned"  urgent />
        <StatCard label="Critical"         value={metrics.critical}         sub={`${metrics.high} high priority active`}                    icon={Flame}         color="red"    to="/admin/tickets"               quickFilter="critical"    urgent />
        <StatCard label="Closed This Week" value={metrics.closedThisWeek}   sub={`${metrics.closed} total closed`}                          icon={CheckCircle2}  color="green" />
        <StatCard label="Avg Rating"       value={avgRating != null ? `${avgRating.toFixed(1)}/5` : "—"} sub={`${ratingsQuery.data?.total_ratings ?? 0} ratings`} icon={TrendingUp} color="purple" to="/admin/ratings" />
        <StatCard label="Users"            value={metrics.activeUsers}      sub="Active end users"                                          icon={Users}         color="orange" to="/admin/organization/users" />
        <StatCard label="Workers"          value={metrics.activeWorkers}    sub="Active technicians"                                        icon={HardHat}       color="orange" to="/admin/organization/workers" />
      </div>

      {/* ── Main grid ───────────────────────────────────────────────── */}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">

        {/* Left column */}
        <div className="flex flex-col gap-6">

          {/* Tickets Needing Attention */}
          <div>
            <SectionHeader
              title="Needs Attention"
              icon={ShieldAlert}
              action={
                <Button asChild size="sm" variant="ghost" className="text-xs gap-1 text-gray-500">
                  <Link to="/admin/tickets">View all <ArrowRight className="h-3 w-3" /></Link>
                </Button>
              }
            />
            <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              {attentionTickets.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <CheckCircle2 className="h-10 w-10 text-green-400 mb-3" />
                  <p className="text-sm font-medium text-gray-600">All clear — no urgent tickets right now.</p>
                  <p className="text-xs text-gray-400 mt-1">High priority and unassigned tickets will appear here.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50/80">
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide pl-5">Ticket</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Priority</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Assigned</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide pr-5">Age</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attentionTickets.map((t) => {
                      const priorityConfig = getPriorityConfig(t.ticketPriority)
                      const statusConfig = getStatusConfig(t.ticketStatus)
                      return (
                        <TableRow
                          key={t.id}
                          onClick={() => navigate({ to: "/admin/tickets/$ticketId", params: { ticketId: String(t.id) } })}
                          className="cursor-pointer hover:bg-orange-50/40 transition-colors"
                        >
                          <TableCell className="pl-5 font-mono text-xs font-semibold text-gray-700">#{t.id}</TableCell>
                          <TableCell className="text-xs text-gray-600 max-w-[160px] truncate">{t.categoryName ?? "—"}</TableCell>
                          <TableCell>
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                              style={{ color: priorityConfig.color, backgroundColor: priorityConfig.bgColor }}
                            >
                              {typeof priorityConfig.icon === "string" ? priorityConfig.icon : <priorityConfig.icon className="h-3 w-3" />}
                              {toPascalCase(t.ticketPriority)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                              style={{ color: statusConfig.color, backgroundColor: statusConfig.bgColor }}
                            >
                              <statusConfig.icon className="h-3 w-3" />
                              {toPascalCase(t.ticketStatus)}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-gray-500">
                            {t.assignedWorkerName ?? (
                              <span className="text-amber-600 font-medium">Unassigned</span>
                            )}
                          </TableCell>
                          <TableCell className="pr-5 text-xs text-gray-400">{formatRelativeTime(t.createdAt)}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </Card>
          </div>

          {/* Recently Closed */}
          <div>
            <SectionHeader title="Recently Closed" icon={CheckCircle2} />
            <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              {recentlyClosed.length === 0 ? (
                <div className="py-8 text-center text-sm text-gray-400">No closed tickets yet.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50/80">
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide pl-5">Ticket</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Priority</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Resolved by</TableHead>
                      <TableHead className="text-xs font-semibold text-gray-500 uppercase tracking-wide pr-5">Closed</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentlyClosed.map((t) => {
                      const priorityConfig = getPriorityConfig(t.ticketPriority)
                      return (
                        <TableRow
                          key={t.id}
                          onClick={() => navigate({ to: "/admin/tickets/$ticketId", params: { ticketId: String(t.id) } })}
                          className="cursor-pointer hover:bg-gray-50 transition-colors"
                        >
                          <TableCell className="pl-5 font-mono text-xs font-semibold text-gray-700">#{t.id}</TableCell>
                          <TableCell className="text-xs text-gray-600 max-w-[160px] truncate">{t.categoryName ?? "—"}</TableCell>
                          <TableCell>
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                              style={{ color: priorityConfig.color, backgroundColor: priorityConfig.bgColor }}
                            >
                              {typeof priorityConfig.icon === "string" ? priorityConfig.icon : <priorityConfig.icon className="h-3 w-3" />}
                              {toPascalCase(t.ticketPriority)}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-gray-500">{t.assignedWorkerName ?? "—"}</TableCell>
                          <TableCell className="pr-5 text-xs text-gray-400">{formatRelativeTime(t.closedAt)}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </Card>
          </div>
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-6">

          {/* Worker Workload */}
          <div>
            <SectionHeader
              title="Team Workload"
              icon={HardHat}
              action={
                <Button asChild size="sm" variant="ghost" className="text-xs gap-1 text-gray-500">
                  <Link to="/admin/organization/workers">Manage <ArrowRight className="h-3 w-3" /></Link>
                </Button>
              }
            />
            <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
              <CardContent className="pt-5 pb-5 flex flex-col gap-4">
                {workersQuery.isLoading && (
                  <div className="flex flex-col gap-3 animate-pulse">
                    {[1,2,3].map(i => <div key={i} className="h-8 rounded bg-gray-100" />)}
                  </div>
                )}
                {!workersQuery.isLoading && workerWorkload.length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">No workers configured yet.</p>
                )}
                {workerWorkload.map((w) => {
                  const barColor = w.pct >= 90 ? "bg-red-500" : w.pct >= 70 ? "bg-amber-500" : "bg-green-500"
                  const textColor = w.pct >= 90 ? "text-red-600" : w.pct >= 70 ? "text-amber-600" : "text-green-600"
                  return (
                    <div key={w.id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700 truncate max-w-[180px]">{w.name}</span>
                        <span className={`text-xs font-semibold tabular-nums ${textColor}`}>
                          {w.count}/{w.max}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                          style={{ width: `${w.pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div>
            <SectionHeader title="Quick Actions" icon={Zap} />
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Manage Users",  icon: Users,      to: "/admin/organization/users",    color: "hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700" },
                { label: "Workers",       icon: HardHat,    to: "/admin/organization/workers",  color: "hover:bg-orange-50 hover:border-orange-200 hover:text-orange-700" },
                { label: "Analytics",     icon: BarChart2,  to: "/admin/analytics",             color: "hover:bg-purple-50 hover:border-purple-200 hover:text-purple-700" },
                { label: "SLA Rules",     icon: Settings2,  to: "/admin/sla",                   color: "hover:bg-green-50 hover:border-green-200 hover:text-green-700" },
                { label: "All Tickets",   icon: TicketIcon, to: "/admin/tickets",               color: "hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700" },
                { label: "Ratings",       icon: TrendingUp, to: "/admin/ratings",               color: "hover:bg-amber-50 hover:border-amber-200 hover:text-amber-700" },
              ].map(({ label, icon: Icon, to, color }) => (
                <Link key={to} to={to}>
                  <div className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white p-4 text-gray-600 transition-all duration-150 cursor-pointer ${color} hover:shadow-sm`}>
                    <Icon className="h-5 w-5" />
                    <span className="text-xs font-medium">{label}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Ticket breakdown */}
          <div>
            <SectionHeader title="Status Breakdown" icon={TicketIcon} />
            <Card className="rounded-2xl border border-gray-200 bg-white shadow-sm">
              <CardContent className="pt-5 pb-5 flex flex-col gap-3">
                {(["OPEN","IN_PROGRESS","REOPENED","CLOSED"] as const).map((status) => {
                  const count = tickets.filter((t) => t.ticketStatus === status).length
                  const total = tickets.length || 1
                  const pct = Math.round((count / total) * 100)
                  const cfg = getStatusConfig(status)
                  return (
                    <div key={status} className="flex items-center gap-3">
                      <div className="w-24 text-xs font-medium text-gray-500 shrink-0">{toPascalCase(status)}</div>
                      <div className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: cfg.color }}
                        />
                      </div>
                      <div className="w-8 text-right text-xs font-semibold tabular-nums text-gray-600">{count}</div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </div>

        </div>
      </div>
    </div>
  )
}

export default OrgAdminDashboardPage