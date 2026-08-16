import { createFileRoute, redirect } from '@tanstack/react-router'
import {
  getTicketById,
  getTicketHistory,
} from '@/Services/TicketService'
import TicketChat from '@/components/Ticket/TicketChat'
import TicketActions from '@/components/Ticket/TicketActions'
import TicketDetails   from '@/components/Ticket/TicketDetails'
import TicketHistory from '@/components/Ticket/TicketHistory'
import useAuthStore from '@/Store/auth.store'
import { get_form_submission_by_id } from '@/Services/FormServices'
import { getTicketRating } from '@/Services/TicketRatingService'
import { useQuery } from '@tanstack/react-query'
import { TicketStatusEnum } from '@/enum/ticketStatusEnum'
export const Route = createFileRoute('/staff/tickets/$ticketId')({
  component: TicketDetailsPage,
  
})

function TicketDetailsPage() {
  const { ticketId } = Route.useParams()
  const id = Number(ticketId)
  const { user } = useAuthStore()



  const {
    data:ticket,
    isLoading,
    isError,
  
  }=useQuery({
    queryKey:["ticketData",id],
    queryFn:()=>getTicketById(id),
    enabled:!!id
  })


  const {
    data:history,
    isLoading:isHistoryLoading,
    isError:isHistoryError,

  }=useQuery({
    queryKey:["ticketHistory",id],
    queryFn:()=>getTicketHistory(id),
    enabled:!!ticket
  })


  const{
    data:formSubmissionData,
    isLoading:isformSubmissionDataLoading,
    isError:isformSubmissionDataError,

  }=useQuery({
    queryKey:["formSubmissionData",id],
    queryFn:()=>get_form_submission_by_id(ticket!.formSubmissionID),
    enabled:!!ticket && !!history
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
    return <div className="p-6 text-center text-red-500">Ticket not found</div>
  }
  if (isformSubmissionDataError || isHistoryError || isError){
        return <div className="p-6 text-center text-gray-600">Error Loading ticket details...</div>

  }

  return (
    <div className='flex flex-row h-full overflow-hidden'>
      <aside className=' p-2 flex flex-col gap-6 w-full md:w-100 shrink-0 overflow-y-auto bg-background   text-foreground  border-r-gray-50'>
          <TicketDetails 
          categoria={ticket.categoryName}
           prioridade={ticket.ticketPriority}
           createdAt={ticket.createdAt}
           assignedTo={ticket.assignedWorkerName ?? "Unassigned"}
           creatorName={ticket.creatorName}
           ticketStatus={ticket.ticketStatus}
           ticketId={Number(ticketId)}
           existingRating={existingRating}
         />

         <TicketActions ticket={ticket} userRole={user!.role}  formSubmissionData={formSubmissionData} existingRating={existingRating}/>

         <TicketHistory history={history!} />

   
      </aside>
      <div className='flex flex-1 min-w-0'>
          <TicketChat ticket={ticket} userDetails={user}/>
      </div>
    </div>
  )
}
