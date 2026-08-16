import { createFileRoute } from '@tanstack/react-router'
import { DataTableV2 } from '@/components/ui/data-table-v2'
import { getTicketsByWorkerId } from '@/Services/TicketService'
import useAuthStore from "@/Store/auth.store"
import TicketStatusEnum from '@/enum/ticketStatusEnum'

type TicketStatusValues = typeof TicketStatusEnum[keyof typeof TicketStatusEnum]

type TicketsSearch = {
  status?: TicketStatusValues
}

import { useQuery } from '@tanstack/react-query'
export const Route = createFileRoute('/staff/tickets/')({
  component: TicketsPage,
  validateSearch: (search: TicketsSearch): TicketsSearch => search,

})





function TicketsPage() {
  const search = Route.useSearch()

  const { user } = useAuthStore()
  const WORKER_ID = user!.userId 


  const {
    data:tickets,
    isLoading,
    isError,
  } = useQuery(({
    queryKey:["staffTickets", WORKER_ID],
    queryFn:()=>getTicketsByWorkerId(WORKER_ID),
    enabled:!!WORKER_ID

  }))





  

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-lg font-semibold">
        Loading your tickets...
      </div>
    )
  }
  if(isError){
   return (
      <div className="min-h-screen flex items-center justify-center text-lg font-semibold">
        Error Loading your tickets...
      </div>
    )

  }


  const initialFilter = search.status

  return (
    <div className="container mx-auto">
     
        <DataTableV2 data={tickets!}  initialFilter={initialFilter!} />
      
    </div>
  )
}
