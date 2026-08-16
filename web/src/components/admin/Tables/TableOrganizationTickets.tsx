import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  Search,
  User,
  Eye,
  Users,
  Ticket as TicketIcon,
  UserPlus,
  AlertCircle,
} from "lucide-react"

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

import type { TicketFromAPI } from "@/Services/TicketService"
import { getStatusConfig, getPriorityConfig } from "@/consts/ticketColorsConfig"
import { toPascalCase } from "@/utils/camelCase"
import { TicketStatusEnum } from "@/enum/ticketStatusEnum"
import { TicketPriorityEnum } from "@/enum/ticketPriorityEnum"

/* -------------------------------------------------------------------------- */
/*                                    Types                                   */
/* -------------------------------------------------------------------------- */

export type WorkerOption = {
  id: string
  name: string
  email: string
}

export type StatusFilter = "ALL" | (typeof TicketStatusEnum)[keyof typeof TicketStatusEnum]

export type QuickFilter =
  | "all"
  | "in_progress"
  | "unassigned"
  | "critical"

export type PriorityFilter = "ALL" | TicketPriorityEnum

type Props = {
  tickets: TicketFromAPI[]
  workers: WorkerOption[]

  onAssign: (ticketId: number) => void
  onChangePriority: (ticket: TicketFromAPI) => void
  quickFilter?: QuickFilter
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */



function formatDate(iso?: string | null) {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function getAssigneeLabel(ticket: TicketFromAPI, workers: WorkerOption[]) {
  if (!ticket.assignedTo) return "Unassigned"
  const w = workers.find((x) => x.id === String(ticket.assignedTo))
  return w?.name || w?.email || `Worker ${ticket.assignedTo}`
}

/* -------------------------------------------------------------------------- */
/*                                  Component                                 */
/* -------------------------------------------------------------------------- */

export function TableOrganizationTickets({
  tickets,
  workers,
  onAssign,
  onChangePriority,
  quickFilter = "all" ,
}: Props) {

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("ALL")
  const navigate = useNavigate()

  useEffect(() => {
    if (quickFilter === "in_progress") {
      setStatusFilter(TicketStatusEnum.IN_PROGRESS)
      setPriorityFilter("ALL")
    } else if (quickFilter === "critical") {
      setStatusFilter("ALL")
      setPriorityFilter(TicketPriorityEnum.CRITICAL)
    } else {
      setStatusFilter("ALL")
      setPriorityFilter("ALL")
    }
  }, [quickFilter])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim()

    return tickets.filter((t) => {
      const matchesText =
        !term ||
        t.id!.toString().toLowerCase().includes(term) ||
        t.categoryName!.toLowerCase().includes(term) || 
        t.description?.toLowerCase().includes(term) ||
        t.serviceName?.toLowerCase().includes(term) ||
        t.categoryName?.toLowerCase().includes(term) ||
        t.assignedWorkerName?.toLowerCase().includes(term) ||

        t.creatorName!.toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "ALL" ||
        (t.ticketStatus ?? "").toUpperCase() === statusFilter

      const matchesPriority =
        priorityFilter === "ALL" ||
        (t.ticketPriority ?? "").toUpperCase() === priorityFilter

      const matchesQuickFilter =
        quickFilter === "all" ||
        (quickFilter === "in_progress" &&
          (t.ticketStatus ?? "").toUpperCase() === TicketStatusEnum.IN_PROGRESS) ||
        (quickFilter === "unassigned" && !t.assignedTo) ||
        (quickFilter === "critical" &&
          (t.ticketPriority ?? "").toUpperCase() === TicketPriorityEnum.CRITICAL)

      return (
        matchesText &&
        matchesStatus &&
        matchesPriority &&
        matchesQuickFilter
      )
    })
  }, [tickets, search, statusFilter, priorityFilter, quickFilter])

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, priorityFilter, pageSize])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const start = (page - 1) * pageSize
  const end = start + pageSize
  const pageItems = filtered.slice(start, end)

  return (
    <Card className="rounded-xl border border-gray-200 shadow-sm bg-white p-6 w-full h-full">
      <CardHeader className="border-b border-gray-100">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CardTitle className="flex items-center gap-3 text-lg font-semibold">
            <div className="p-2 bg-orange-500 rounded-lg">
              <TicketIcon className="h-5 w-5 text-white" />
            </div>
            All Tickets
            <Badge className="ml-2 bg-orange-200 text-orange-800">
              {filtered.length}
            </Badge>
          </CardTitle>

          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            {/* Status */}
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as StatusFilter)}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All</SelectItem>
                <SelectItem value={TicketStatusEnum.OPEN}>Open</SelectItem>
                <SelectItem value={TicketStatusEnum.IN_PROGRESS}>In Progress</SelectItem>
                  <SelectItem value={TicketStatusEnum.REOPENED}>Reopened</SelectItem>
                <SelectItem value={TicketStatusEnum.CLOSED}>Closed</SelectItem>
              </SelectContent>
            </Select>

            {/* Priority */}
            <Select
              value={priorityFilter}
              onValueChange={(v) =>
                setPriorityFilter(v as PriorityFilter)
              }
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All</SelectItem>
                <SelectItem value={TicketPriorityEnum.LOW}>Low</SelectItem>
                <SelectItem value={TicketPriorityEnum.MEDIUM}>Medium</SelectItem>
                <SelectItem value={TicketPriorityEnum.HIGH}>High</SelectItem>
                <SelectItem value={TicketPriorityEnum.CRITICAL}>Critical</SelectItem>
              </SelectContent>
            </Select>

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                className="pl-10 md:w-[260px]"
                placeholder="Search by ID, category, service, description or creator..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {pageItems.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            No tickets found
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Assigned to</TableHead>
                  <TableHead>Created by</TableHead>
                  <TableHead>Created at</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageItems.map((ticket) => (
                  <TableRow
                    key={ticket.id}
                    className="cursor-pointer hover:bg-orange-200 transition-colors"
                    onClick={(e) => {
                      // Evita navegar quando se clica nos botões de acção
                      const target = e.target as HTMLElement
                      if (target.closest("button") || target.closest("a")) return
                      navigate({ to: "/admin/tickets/$ticketId", params: { ticketId: ticket.id.toString() } })
                    }}
                  >
                    <TableCell className="font-mono text-xs font-semibold text-orange-600">
                      #{ticket.id}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const statusConfig = getStatusConfig(ticket.ticketStatus);
                        return (
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold text-xs"
                            style={{
                              color: statusConfig.color,
                              backgroundColor: statusConfig.bgColor,
                              border: `1px solid ${statusConfig.color}40`,
                            }}
                          >
                            <statusConfig.icon className="h-3 w-3" />
                            {toPascalCase(ticket.ticketStatus)}
                          </span>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const priorityConfig = getPriorityConfig(ticket.ticketPriority);
                        return (
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold text-xs"
                            style={{
                              color: priorityConfig.color,
                              backgroundColor: priorityConfig.bgColor,
                              border: `1px solid ${priorityConfig.color}40`,
                            }}
                          >
                            {typeof priorityConfig.icon === 'string' ? (
                              <span>{priorityConfig.icon}</span>
                            ) : (
                              <priorityConfig.icon className="h-3 w-3" />
                            )}
                            {toPascalCase(ticket.ticketPriority)}
                          </span>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-blue-600" />
                        {ticket.assignedTo ? (
                          <Link
                            to="/admin/users/$userId"
                            params={{ userId: String(ticket.assignedTo) }}
                            className="text-sm text-blue-700 hover:underline cursor-pointer"
                          >
                            {getAssigneeLabel(ticket, workers)}
                          </Link>
                        ) : (
                          <span className="text-sm text-gray-500">Unassigned</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-gray-500" />
                        {ticket.userID && ticket.creatorName !== "[Deleted User]" ? (
                          <Link
                            to="/admin/users/$userId"
                            params={{ userId: String(ticket.userID) }}
                            className="text-sm text-gray-700 hover:text-black hover:underline cursor-pointer"
                          >
                            {ticket.creatorName ?? "—"}
                          </Link>
                        ) : (
                          <span className="text-sm text-gray-500">{ticket.creatorName ?? "—"}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-bold text-gray-600">
                      {formatDate(ticket.createdAt)}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-gray-800">
                      {ticket.categoryName ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {/* Change Priority Button */}
                        <TooltipProvider>
                          <Tooltip delayDuration={400} disableHoverableContent>
                            <TooltipTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="hover:text-orange-300 hover:scale-150 cursor-pointer"
                                onClick={() => onChangePriority(ticket)}
                                aria-label={`Change priority for ticket #${ticket.id}`}
                              >
                                <AlertCircle className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Change Priority</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        {/* View Ticket Button */}
                        <TooltipProvider>
                          <Tooltip delayDuration={400} disableHoverableContent>
                            <TooltipTrigger asChild>
                              <Button size="sm" variant="ghost" asChild
                                className="hover:text-orange-300 hover:scale-150 cursor-pointer"
                                aria-label={`View details for ticket #${ticket.id}`}
                              >
                                <Link
                                  to="/admin/tickets/$ticketId"
                                  params={{ ticketId: ticket.id.toString() }}
                                >
                                  <Eye className="h-4 w-4" />
                                </Link>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">View Ticket Info</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        {/* Assign Worker Button */}
                        <TooltipProvider>
                          <Tooltip delayDuration={400} disableHoverableContent>
                            <TooltipTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="hover:text-orange-300 hover:scale-150 cursor-pointer"
                                onClick={() => onAssign(ticket.id)}
                                aria-label={`Assign worker to ticket #${ticket.id}`}
                              >
                                <UserPlus className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Assign Ticket</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            
          </>
        )}
      </CardContent>
      <CardFooter className="flex items-center justify-between border-t px-6 py-4 mt-auto">
       
              <span className="text-sm text-gray-600">
                Page {page} / {totalPages}
              </span>

              <div className="flex items-center gap-2">
                <Select
                  value={String(pageSize)}
                  onValueChange={(v) => setPageSize(Number(v))}
                >
                  <SelectTrigger className="w-[110px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5 / page</SelectItem>
                    <SelectItem value="10">10 / page</SelectItem>
                    <SelectItem value="20">20 / page</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
      </CardFooter>
    </Card>
  )
}
