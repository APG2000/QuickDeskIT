import { createFileRoute, useSearch, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import useAuthStore from "@/Store/auth.store"

import {
  AssignTicketToWorker,
  updateTicketPriority,
  getAllTickets,
  type TicketFromAPI,
} from "@/Services/TicketService"

import { TableOrganizationTickets } from "@/components/admin/Tables/TableOrganizationTickets"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { AlertCircle } from "lucide-react"
import { fetchOrgWorkers, type WorkerOption } from "@/Services/UserServices"
import { USER_ROLES } from "@/consts/userRolesConsts"
import { TicketPriorityEnum } from "@/enum/ticketPriorityEnum"

function getCurrentOrgId(): number {
  return 1
}

export const Route = createFileRoute("/admin/tickets/")({
    validateSearch: (search: Record<string, unknown>) => ({
    quickFilter:
      typeof search.quickFilter === "string" ? search.quickFilter : "all",
  }),
  component: AdminTicketsPage,
})

/* -------------------------------------------------------------------------- */
/*                                  Component                                 */
/* -------------------------------------------------------------------------- */

function AdminTicketsPage() {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const currentUserId = user?.userId
  const orgId = getCurrentOrgId()
  const search = useSearch({ from: "/admin/tickets/" })
  const quickFilter = (search.quickFilter ?? "all") as import("@/components/admin/Tables/TableOrganizationTickets").QuickFilter
  const navigate = useNavigate()

  const { data: tickets = [], isLoading: ticketsLoading } = useQuery({
    queryKey: ["adminTickets", orgId],
    queryFn: () => getAllTickets(orgId),
  })

  const { data: workers = [], isLoading: workersLoading } = useQuery({
    queryKey: ["orgWorkers", orgId],
    queryFn: () => fetchOrgWorkers(orgId),
  })

  const isLoading = ticketsLoading || workersLoading

  const ticketsList = tickets as TicketFromAPI[]
  const workersList = workers as WorkerOption[]

  /* ----------------------------- Assign modal ------------------------------ */

  const [assignOpen, setAssignOpen] = useState(false)
  const [assignTicketId, setAssignTicketId] = useState<number | null>(null)
  const [selectedWorkerId, setSelectedWorkerId] = useState("")
  const [assignError, setAssignError] = useState<string | null>(null)

  const assignMutation = useMutation({
    mutationFn: (params: { ticketId: number; workerId: string; workerName: string; assignedBy: string }) =>AssignTicketToWorker(params.ticketId, params.workerId, params.workerName, params.assignedBy),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adminTickets", orgId] })
      setAssignOpen(false)
      setSelectedWorkerId("")
      navigate({ to: "/admin/tickets", search: { quickFilter: "all" } })
      toast.success("Ticket assigned successfully", {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })
    },
    onError: (error: any) => {
      toast.error("Failed to assign ticket: " + (error?.message ?? "Unknown error"), {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
    },
  })

  const openAssign = (ticketId: number) => {
    setAssignTicketId(ticketId)
    setSelectedWorkerId("")
    setAssignError(null)
    setAssignOpen(true)
  }

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!assignTicketId || !selectedWorkerId) {
      setAssignError("Please select a worker.")
      return
    }

    const selectedWorker = workersList.find(worker => worker.id === selectedWorkerId)
    if (!selectedWorker) {
      setAssignError("Selected worker not found.")
      return
    }

    assignMutation.mutate({
      ticketId: assignTicketId,
      workerId: selectedWorkerId,
      workerName: selectedWorker.name,
      assignedBy: `${user?.firstName ?? ""} ${user?.lastName ?? ""}`
    })
  }

  /* --------------------------- Priority modal ------------------------------ */

  const [priorityOpen, setPriorityOpen] = useState(false)
  const [priorityTicket, setPriorityTicket] = useState<TicketFromAPI | null>(null)
  const [priorityValue, setPriorityValue] = useState("")
  const [priorityError, setPriorityError] = useState<string | null>(null)

  const priorityMutation = useMutation({
    mutationFn: (params: { ticketId: number; priority: string; userId: string }) =>
      updateTicketPriority(params.ticketId, params.priority as any, params.userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adminTickets", orgId] })
      setPriorityOpen(false)
      navigate({ to: "/admin/tickets", search: { quickFilter: "all" } })
      toast.success("Priority updated successfully", {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })
    },
    onError: (error: any) => {
      toast.error("Failed to update priority: " + (error?.message ?? "Unknown error"), {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
    },
  })

  const openPriority = (ticket: TicketFromAPI) => {
    setPriorityTicket(ticket)
    setPriorityValue(ticket.ticketPriority ?? "")
    setPriorityError(null)
    setPriorityOpen(true)
  }

  const handlePrioritySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!priorityTicket || !priorityValue || !currentUserId) return

    priorityMutation.mutate({
      ticketId: priorityTicket.id,
      priority: priorityValue,
      userId: currentUserId,
    })
  }


  /* -------------------------------- Render -------------------------------- */

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-orange-500 border-r-transparent"></div>
          <p className="mt-4 text-lg font-semibold text-gray-700">Loading tickets...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-6 bg-gray-50/50 h-full w-full">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          Organization Tickets
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          View and manage all organization tickets
        </p>
      </div>

      <TableOrganizationTickets
        tickets={ticketsList}
        workers={workersList}
        onAssign={openAssign}
        onChangePriority={openPriority}
        quickFilter={quickFilter}
      />

      {/* Assign modal */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Ticket</DialogTitle>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleAssignSubmit}>
            <Select
              value={selectedWorkerId}
              onValueChange={setSelectedWorkerId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select worker" />
              </SelectTrigger>
              <SelectContent>
                {workersList
                  .filter((w) => w.role === USER_ROLES.ORG_WORKER)
                  .map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.email})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>

            {assignError && (
              <div className="flex items-center gap-2 text-sm text-red-600">
                <AlertCircle className="h-4 w-4" />
                {assignError}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setAssignOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Assign</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Priority modal */}
      <Dialog open={priorityOpen} onOpenChange={setPriorityOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Priority</DialogTitle>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handlePrioritySubmit}>
            <Select
              value={priorityValue}
              onValueChange={setPriorityValue}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TicketPriorityEnum.LOW}>Low</SelectItem>
                <SelectItem value={TicketPriorityEnum.MEDIUM}>Medium</SelectItem>
                <SelectItem value={TicketPriorityEnum.HIGH}>High</SelectItem>
                <SelectItem value={TicketPriorityEnum.CRITICAL}>Critical</SelectItem>
              </SelectContent>
            </Select>

            {priorityError && (
              <div className="flex items-center gap-2 text-sm text-red-600">
                <AlertCircle className="h-4 w-4" aria-label="Error icon" />
                {priorityError}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setPriorityOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default AdminTicketsPage
