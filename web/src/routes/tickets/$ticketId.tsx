import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router"
import TicketChat from "@/components/Ticket/TicketChat"
import TicketDetails from "@/components/Ticket/TicketDetails"
import TicketActions from "@/components/Ticket/TicketActions"
import TicketHistory from "@/components/Ticket/TicketHistory"
import useAuthStore from "@/Store/auth.store"
import { get_form_submission_by_id } from "@/Services/FormServices"
import { getTicketById, getTicketHistory } from "@/Services/TicketService"
import { useQuery } from "@tanstack/react-query"
import { useIsMobile } from "@/hooks/use-mobile"
import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowLeft, Info, X } from "lucide-react"
import { getStatusConfig } from "@/consts/ticketColorsConfig"
import { toPascalCase } from "@/utils/camelCase"

export const Route = createFileRoute("/tickets/$ticketId")({
  component: TicketInfoEndUser,
})

function MobileInfoSheet({
  ticket,
  history,
  formSubmissionData,
  userRole,
  onClose,
}: {
  ticket: any
  history: any[]
  formSubmissionData: any
  userRole: string
  onClose: () => void
}) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-background rounded-t-3xl max-h-[88vh] flex flex-col"
        >
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
          </div>
          <div className="flex items-center justify-between px-5 py-3 border-b shrink-0">
            <h2 className="text-base font-bold">Ticket #{ticket.id} Info</h2>
            <button onClick={onClose} className="p-1.5 rounded-full hover:bg-muted transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="overflow-y-auto flex-1 pb-8">
            <TicketDetails
              ticketId={ticket.id}
              categoria={ticket.categoryName}
              prioridade={ticket.ticketPriority}
              createdAt={ticket.createdAt}
              assignedTo={ticket.assignedWorkerName ?? null}
              ticketStatus={ticket.ticketStatus}
              creatorName={ticket.creatorName}
            />
            <TicketActions
              ticket={ticket}
              userRole={userRole}
              formSubmissionData={formSubmissionData}
            />
            <div className="px-4 pt-2 pb-2">
              <TicketHistory history={history} />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

function TicketInfoEndUser() {
  const { user } = useAuthStore()
  const { ticketId } = useParams({ from: "/tickets/$ticketId" })
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const [infoOpen, setInfoOpen] = useState(false)

  const { data: TicketInfo, isLoading, isError, error } = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: () => getTicketById(Number(ticketId)),
  })

  const { isLoading: isFormLoading, data: formSubmissionData } = useQuery({
    queryKey: ["formSubmission", TicketInfo?.formSubmissionID],
    queryFn: () => get_form_submission_by_id(TicketInfo!.formSubmissionID),
    enabled: !!TicketInfo?.formSubmissionID,
  })

  const { isLoading: isHistoryLoading, data: history } = useQuery({
    queryKey: ["ticketHistory", ticketId],
    queryFn: () => getTicketHistory(Number(ticketId)),
    enabled: !!ticketId,
  })

  if (isLoading || isHistoryLoading || isFormLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4" />
          <p className="text-muted-foreground">Loading ticket information...</p>
        </div>
      </div>
    )
  }

  if (error || !TicketInfo || isError) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="text-center max-w-md p-6">
          <div className="bg-red-100 rounded-full h-16 w-16 flex items-center justify-center mx-auto mb-4">
            <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold mb-2">Error Loading Ticket</h2>
          <p className="text-muted-foreground mb-4">
            {(error as Error)?.message || "Ticket not found."}
          </p>
          <a href="/tickets/myTickets" className="inline-block bg-orange-600 text-white px-6 py-2 rounded-lg hover:bg-orange-700 transition-colors">
            Back to my tickets
          </a>
        </div>
      </div>
    )
  }

  const statusConfig = getStatusConfig(TicketInfo.ticketStatus)

  // ── MOBILE ───────────────────────────────────────────────────────────────────
  if (isMobile) {
    return (
      <div className="fixed inset-0 flex flex-col bg-background">
        <div className="flex items-center gap-2 px-3 py-2.5 border-b bg-background shrink-0 z-10">
          <button
            onClick={() => navigate({ to: "/tickets/myTickets" })}
            className="p-1.5 rounded-full hover:bg-muted transition-colors shrink-0"
            aria-label="Back to tickets"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm leading-tight truncate">Ticket #{TicketInfo.id}</p>
            <p className="text-xs text-muted-foreground truncate">
              {TicketInfo.serviceName} · {TicketInfo.categoryName}
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
            style={{
              color: statusConfig.color,
              backgroundColor: statusConfig.bgColor,
              border: `1px solid ${statusConfig.color}40`,
            }}
          >
            <statusConfig.icon className="h-3 w-3" />
            {toPascalCase(TicketInfo.ticketStatus)}
          </span>
          <button
            onClick={() => setInfoOpen(true)}
            className="p-2 rounded-full hover:bg-muted transition-colors shrink-0"
            aria-label="View ticket info"
          >
            <Info className="h-5 w-5 text-orange-600" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <TicketChat
            ticket={TicketInfo}
            userDetails={user}
            formSubmissionData={formSubmissionData}
            ticketHistory={history ?? []}
            userRole={user!.role}
          />
        </div>

        {infoOpen && (
          <MobileInfoSheet
            ticket={TicketInfo}
            history={history ?? []}
            formSubmissionData={formSubmissionData}
            userRole={user!.role}
            onClose={() => setInfoOpen(false)}
          />
        )}
      </div>
    )
  }

  // ── DESKTOP ──────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 top-17 flex flex-row w-full overflow-hidden">
      <aside className="flex flex-col gap-6 w-full md:w-100 shrink-0 overflow-y-auto bg-background text-foreground border-r p-5">
        <TicketDetails
          ticketId={Number(ticketId)}
          categoria={TicketInfo.categoryName}
          prioridade={TicketInfo.ticketPriority}
          createdAt={TicketInfo.createdAt}
          assignedTo={TicketInfo.assignedWorkerName ?? null}
          ticketStatus={TicketInfo.ticketStatus}
          creatorName={TicketInfo.creatorName}
        />
        <TicketActions
          ticket={TicketInfo}
          userRole={user!.role}
          formSubmissionData={formSubmissionData}
        />
        <TicketHistory history={history ?? []} />
      </aside>
      <main className="flex-1 h-full min-h-0 overflow-hidden">
        <TicketChat
          ticket={TicketInfo}
          userDetails={user}
          formSubmissionData={formSubmissionData}
          ticketHistory={history ?? []}
          userRole={user!.role}
        />
      </main>
    </div>
  )
}

export default TicketInfoEndUser