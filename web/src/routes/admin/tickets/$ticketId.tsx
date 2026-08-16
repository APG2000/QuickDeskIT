import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  getTicketById,
  getTicketHistory,
  type TicketHistoryFromAPI
} from '@/Services/TicketService'
import type TicketType from '@/types/ticket'
import TicketActions from '@/components/Ticket/TicketActions'
import TicketMessagesHistory from '@/components/Ticket/TicketMessageHistory'
import TicketDetails   from '@/components/Ticket/TicketDetails'
import TicketHistory from '@/components/Ticket/TicketHistoryV2'
import TicketChat from '@/components/Ticket/TicketChat'
import useAuthStore from '@/Store/auth.store'
import { get_form_submission_by_id } from '@/Services/FormServices'
import { getTicketRating } from '@/Services/TicketRatingService'
import { useQuery } from '@tanstack/react-query'
import ErrorModal from '@/components/common/ErrorModal'
import { TicketStatusEnum } from '@/enum/ticketStatusEnum'

export const Route = createFileRoute('/admin/tickets/$ticketId')({
  component: TicketDetailsPage,
})

function TicketDetailsPage() {
  const { ticketId } = Route.useParams()
  const id = Number(ticketId)

  const { user } = useAuthStore()
  const navigate = Route.useNavigate()

  const { data: ticket, isLoading, isError } = useQuery({
    queryKey: ["ticketData", id],
    queryFn: () => getTicketById(id),
    enabled: !!id,
  })

  const { data: history, isLoading: isHistoryLoading, isError: isHistoryError } = useQuery({
    queryKey: ["ticketHistory", id],
    queryFn: () => getTicketHistory(id),
    enabled: !!ticket,
  })

  const { data: formSubmissionData, isLoading: isformSubmissionDataLoading, isError: isformSubmissionDataError } = useQuery({
    queryKey: ["formSubmissionData", id],
    queryFn: () => get_form_submission_by_id(ticket!.formSubmissionID),
    enabled: !!ticket && !!history,
  })

  const { data: existingRating } = useQuery({
    queryKey: ["ticketRating", id],
    queryFn: () => getTicketRating(id),
    enabled: !!ticket && ticket.ticketStatus === TicketStatusEnum.CLOSED,
  })

  if (isLoading || isHistoryLoading || isformSubmissionDataLoading) {
    return <div className="p-6 text-center text-gray-600">Loading ticket details...</div>
  }

  if (!ticket) {
    return (
      <ErrorModal
        message="Ticket not found. It may have been deleted or you may not have permission to view it."
        onClose={() => navigate({ to: "/admin/tickets" })}
        title="Ticket not found"
        closeLabel="Back to tickets"
      />
    )
  }

  if (isformSubmissionDataError || isHistoryError || isError) {
    return <div className="p-6 text-center text-gray-600">Error Loading ticket details...</div>
  }

  return (
    <div className='flex flex-row top-0 h-screen gap-6 pr-2 pb-10'>
      <aside className='flex flex-1 flex-col gap-5 w-full md:w-100 shrink-0 overflow-y-auto'>
        <TicketDetails
          ticketId={id}
          categoria={ticket.categoryName}
          prioridade={ticket.ticketPriority}
          createdAt={ticket.createdAt}
          assignedTo={ticket.assignedWorkerName ?? "Unassigned"}
          creatorName={ticket.creatorName}
          ticketStatus={ticket.ticketStatus}
          existingRating={existingRating}
        />
        <TicketActions
          ticket={ticket}
          userRole={user!.role}
          formSubmissionData={formSubmissionData}
          existingRating={existingRating}
        />
      </aside>
      <div className='flex flex-1/3 '>
        <TicketHistory history={history} />
        {/* <TicketChat ticket={ticket} userDetails={user} formSubmissionData={formSubmissionData} /> */}
      </div>
    </div>
  )
}