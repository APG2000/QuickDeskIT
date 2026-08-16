import { CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import ShowFormResponses from "@/components/Ticket/ShowFormResponses"
import useAuthStore from "@/Store/auth.store"
import {
  closeTicket,
  updateTicketPriority,
  type TicketFromAPI,
  reopenTicket,
  AssignTicketToWorker,
} from "@/Services/TicketService"
import { fetchOrgWorkers, type WorkerOption } from "@/Services/UserServices"
import type { TicketRatingFromAPI } from "@/Services/TicketRatingService"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { USER_ROLES } from "@/consts/userRolesConsts"
import { TicketStatusEnum } from "@/enum/ticketStatusEnum"
import { AlertCircle, Star, UserPlus } from "lucide-react"
import { motion } from "framer-motion"

export default function TicketActions({
  ticket,
  userRole,
  formSubmissionData,
  existingRating,
}: {
  ticket: TicketFromAPI
  userRole: string
  formSubmissionData: any
  existingRating?: TicketRatingFromAPI | null
}) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  // ── Priority modal state ─────────────────────────────────────────────────────
  const [isPriorityOpen, setIsPriorityOpen] = useState(false)
  const [priorityValue, setPriorityValue] = useState(ticket.ticketPriority)

  // ── Assign modal state ───────────────────────────────────────────────────────
  const [isAssignOpen, setIsAssignOpen] = useState(false)
  const [selectedWorkerId, setSelectedWorkerId] = useState("")
  const [assignError, setAssignError] = useState<string | null>(null)

  // ── Rating modal state ───────────────────────────────────────────────────────
  const [isRatingOpen, setIsRatingOpen] = useState(false)

  // ── Workers query ────────────────────────────────────────────────────────────
  const { data: workers = [] } = useQuery<WorkerOption[]>({
    queryKey: ["orgWorkers", ticket.organizationID],
    queryFn: () => fetchOrgWorkers(ticket.organizationID),
    enabled: isAssignOpen && user?.role === USER_ROLES.ORG_ADMIN,
  })

  const orgWorkers = workers.filter((w) => w.role === USER_ROLES.ORG_WORKER)

  // ── Invalidate helpers ───────────────────────────────────────────────────────
  const invalidateTicketQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["ticketData", ticket.id] }),
      queryClient.invalidateQueries({ queryKey: ["ticketHistory", ticket.id] }),
      queryClient.invalidateQueries({ queryKey: ["formSubmissionData", ticket.id] }),
    ])
  }

  const [isFormOpen, setIsFormOpen] = useState(false)

  // ── Assign handler ───────────────────────────────────────────────────────────
  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedWorkerId) {
      setAssignError("Please select a worker.")
      return
    }
    const selectedWorker = orgWorkers.find((w) => w.id === selectedWorkerId)
    if (!selectedWorker) {
      setAssignError("Selected worker not found.")
      return
    }
    assignMutation.mutate({
      workerId: selectedWorkerId,
      workerName: selectedWorker.name,
    })
  }

  const openAssign = () => {
    setSelectedWorkerId(ticket.assignedTo ? String(ticket.assignedTo) : "")
    setAssignError(null)
    setIsAssignOpen(true)
  }

  // ── Mutations ────────────────────────────────────────────────────────────────
  const assignMutation = useMutation({
    mutationFn: ({ workerId, workerName }: { workerId: string; workerName: string }) =>
      AssignTicketToWorker(
        ticket.id,
        workerId,
        workerName,
        `${user?.firstName ?? ""} ${user?.lastName ?? ""}`,
      ),
    onSuccess: async () => {
      await invalidateTicketQueries()
      toast.success("Ticket assigned successfully!", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      })
      setIsAssignOpen(false)
      setSelectedWorkerId("")
    },
    onError: (error: any) => {
      toast.error("Failed to assign ticket: " + (error?.message ?? "Unknown error"), {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      })
    },
  })

  const updateTicketPriorityMutation = useMutation({
    mutationFn: (newPriority: string) =>
      updateTicketPriority(ticket.id, newPriority as any, user?.userId ?? ""),
    onSuccess: async () => {
      await invalidateTicketQueries()
      toast.success("Ticket Priority changed successfully!", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      })
      setIsPriorityOpen(false)
    },
    onError: () => {
      toast.error("Error changing Ticket Priority!", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      })
    },
  })

  const reopenTicketMutation = useMutation({
    mutationFn: ({ ticketID, userId }: { ticketID: number; userId: string }) =>
      reopenTicket(ticketID, userId),
    onSuccess: async () => {
      await Promise.all([
        invalidateTicketQueries(),
        queryClient.invalidateQueries({ queryKey: ["ticketRating", ticket.id] }),
      ])
      toast.success("Ticket successfully Reopened", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      })
    },
    onError: () => {
      toast.error("Failed to Reopen the ticket. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      })
    },
  })

  const closeTicketMutation = useMutation({
    mutationFn: ({ ticketID, userId }: { ticketID: number; userId: string }) =>
      closeTicket(ticketID, userId),
    onSuccess: async () => {
      await invalidateTicketQueries()
      toast.success("Ticket successfully Closed", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      })
    },
    onError: () => {
      toast.error("Failed to close the ticket. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      })
    },
  })

  // ── Admin-only actions ───────────────────────────────────────────────────────
  const adminActions = () => (
    <>
      {ticket.ticketStatus !== TicketStatusEnum.CLOSED && (
      <Button
        size="sm"
        variant="outline"
        onClick={openAssign}
        className="w-full mb-2 border-gray-300 font-medium hover:bg-chart-1 hover:text-white cursor-pointer"
      >
        <UserPlus className="h-4 w-4 mr-2" />
        {ticket.assignedTo ? "Reassign Ticket" : "Assign Ticket"}
      </Button>
      )}

      <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {ticket.assignedTo ? "Reassign ticket" : "Assign ticket"}
            </DialogTitle>
            <p className="text-xs text-muted-foreground">Ticket #{ticket.id}</p>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleAssignSubmit}>
            <div className="space-y-1">
              <label className="text-sm font-medium">Worker</label>
              <Select
                value={selectedWorkerId}
                onValueChange={(v) => { setSelectedWorkerId(v); setAssignError(null) }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select worker" />
                </SelectTrigger>
                <SelectContent>
                  {orgWorkers.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {assignError && (
              <div className="flex items-center gap-2 text-sm text-red-600">
                <AlertCircle className="h-4 w-4" />
                {assignError}
              </div>
            )}

            <DialogFooter className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAssignOpen(false)}
                disabled={assignMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!selectedWorkerId || assignMutation.isPending}>
                {assignMutation.isPending ? "Assigning..." : "Assign"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )

  // ── Staff actions ────────────────────────────────────────────────────────────
  const staffActions = () => (
    <div className="gap-2 flex flex-col">
      {ticket.ticketStatus !== TicketStatusEnum.CLOSED && (
      <Button
        size="sm"
        variant="outline"
        onClick={() => setIsPriorityOpen(true)}
        className="w-full border-gray-300 font-medium hover:bg-chart-1 hover:text-white cursor-pointer"
      >
        Change Priority
      </Button>
      )}

      <Dialog open={isPriorityOpen} onOpenChange={setIsPriorityOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change ticket priority</DialogTitle>
            <p className="text-xs text-muted-foreground">Ticket #{ticket.id}</p>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); updateTicketPriorityMutation.mutate(priorityValue) }}
          >
            <div className="space-y-1">
              <label className="text-sm font-medium">Priority</label>
              <Select value={priorityValue} onValueChange={setPriorityValue}>
                <SelectTrigger>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="CRITICAL">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsPriorityOpen(false)}
                disabled={updateTicketPriorityMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateTicketPriorityMutation.isPending}>
                {updateTicketPriorityMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {ticket.ticketStatus !== TicketStatusEnum.CLOSED && userRole !== USER_ROLES.USER && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              className="w-full justify-center border-gray-300 font-medium hover:text-white hover:bg-orange-600 cursor-pointer"
              disabled={closeTicketMutation.isPending}
              aria-label="Close this ticket"
            >
              Close Ticket
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Close ticket #{ticket.id}?</AlertDialogTitle>
              <AlertDialogDescription>
                This will mark the ticket as closed. The user will be notified and
                the ticket will no longer be active. You can reopen it later if needed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => closeTicketMutation.mutate({ ticketID: ticket.id, userId: user!.userId })}
                className="bg-red-600 hover:bg-red-700 cursor-pointer"
              >
                Close Ticket
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {ticket.ticketStatus === TicketStatusEnum.CLOSED && userRole !== USER_ROLES.USER && (
        <Button
          variant="outline"
          className="w-full justify-center border-gray-300 font-medium hover:text-white hover:bg-orange-600 cursor-pointer"
          onClick={() => reopenTicketMutation.mutate({ ticketID: ticket.id, userId: user!.userId })}
          aria-label="Reopen this ticket"
          disabled={reopenTicketMutation.isPending}
        >
          Reopen Ticket
        </Button>
      )}
    </div>
  )

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col p-4 border-b">
      <CardTitle className="text-xl font-semibold mb-4">QUICK ACTIONS</CardTitle>

      {user?.role === USER_ROLES.ORG_ADMIN && adminActions()}
      {(user?.role === USER_ROLES.ORG_WORKER || user?.role === USER_ROLES.ORG_ADMIN) && staffActions()}

      {/* Show Ticket Submission */}
      <div className="flex items-center mt-2">
        <Button
          variant="outline"
          className="w-full justify-center border-gray-300 font-medium hover:text-white hover:bg-orange-600 cursor-pointer"
          onClick={() => setIsFormOpen(true)}
        >
          Show Ticket Submission
        </Button>
        <ShowFormResponses
          formSubmissionData={formSubmissionData}
          serviceName={ticket.serviceName}
          categoryName={ticket.categoryName}
          description={ticket.description ?? undefined}
          open={isFormOpen}
          onOpenChange={setIsFormOpen}
        />
      </div>

      {/* View Rating button + modal — only when a rating exists */}
      {existingRating && (
        <>
          <Button
            variant="outline"
            className="w-full mt-2 justify-center border-gray-300 font-medium hover:text-white hover:bg-orange-600 cursor-pointer"
            onClick={() => setIsRatingOpen(true)}
          >
            <Star className="h-4 w-4 mr-2" />
            View Rating
          </Button>

          <Dialog open={isRatingOpen} onOpenChange={setIsRatingOpen}>
            <DialogContent className="max-w-sm sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Rating Submitted</DialogTitle>
              </DialogHeader>

              <div className="py-2 space-y-3 text-center">
                {/* Stars */}
                <div className="flex justify-center gap-1">
                  {Array.from({ length: 5 }).map((_, index) => {
                    const star = index + 1
                    const isFilled = star <= existingRating.rating
                    return (
                      <motion.div
                        key={star}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{
                          delay: index * 0.05,
                          type: "spring",
                          stiffness: 350,
                          damping: 22,
                        }}
                      >
                        <Star
                          className={
                            isFilled
                              ? "h-8 w-8 fill-yellow-400 text-yellow-400"
                              : "h-8 w-8 fill-none text-gray-300 dark:text-gray-600"
                          }
                          aria-hidden="true"
                        />
                      </motion.div>
                    )
                  })}
                </div>

                {user?.role && user.role !== USER_ROLES.USER ? (
                  existingRating.description ? (
                    <p className="text-sm italic text-foreground/80">
                      "{existingRating.description}"
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">
                      No comment was left for this rating.
                    </p>
                  )
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Thank you for rating! Your feedback helps us improve.
                    </p>
                    {existingRating.description && (
                      <p className="text-sm italic text-foreground/80">
                        "{existingRating.description}"
                      </p>
                    )}
                  </>
                )}
              </div>

              <DialogFooter>
                <Button
                  onClick={() => setIsRatingOpen(false)}
                  className="w-full bg-orange-500 hover:bg-orange-600 cursor-pointer"
                >
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  )
}