import { createFileRoute } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { TicketStats } from "@/components/ui/ticket-stats"
import { TicketGrid, type Ticket } from "@/components/ticket-grid"
import { DataTable } from "@/components/ui/data-table"
import { ticketColumns } from "@/components/ui/ticket-columns"
import { getTicketsByWorkerId, type TicketFromAPI } from "@/Services/TicketService"
import useAuthStore from "@/Store/auth.store"
import { useQuery } from "@tanstack/react-query"
export const Route = createFileRoute("/staff/")({
  component: StaffDashboard,
})



function StaffDashboard() {
  // Simulação de utilizador autenticado (usar um worker que tem tickets no seed)
  const { user } = useAuthStore()
  const WORKER_ID = user!.userId

  const {
    data:tickets,
    isLoading,
    isError,
  } = useQuery(({
    queryKey:["staffTickets"],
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


  return (
    <div className="container mx-auto p-6">
      <div id="ticket-stats-anchor" className="scroll-mt-20" />
        <TicketStats />
      <div />
      
      <hr className="my-8 border-t-2 border-gray-300" />

      <div id="ticket-grid" className="scroll-mt-20" />
      <h1 className="mt-8 text-2xl font-bold">Quick Access</h1>
     
        <TicketGrid tickets={tickets!} />
      
      <div />

      <hr className="my-8 border-t border-gray-300" />

      <div id="ticket-data-table" className="scroll-mt-20" />
      <h1 className="mb-4 text-2xl font-bold">All Tickets</h1>
       <DataTable columns={ticketColumns} data={tickets!} />
      <div />
    </div>
  )
}
