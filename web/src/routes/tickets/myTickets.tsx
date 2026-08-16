import { createFileRoute } from "@tanstack/react-router"
import { getTicketsByUser } from "@/Services/TicketService"
import useAuthStore from "@/Store/auth.store"
import { useQuery } from "@tanstack/react-query"
import { DataTableV2 } from "@/components/ui/data-table-v2"

export const Route = createFileRoute("/tickets/myTickets")({
  component: MyTicketsPage,
})

export default function MyTicketsPage() {
  const user = useAuthStore((state) => state.user)
  const userId = user?.userId

  const {
    data: ticketData,
    isLoading,
  } = useQuery({
    queryKey: ["Myticket", userId],
    queryFn: () => getTicketsByUser(userId!),
  })

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-lg font-semibold">
        Loading your tickets...
      </div>
    )
  }

  return (
    <div className="container mx-auto">
      <DataTableV2 title="My Tickets" data={ticketData ?? []} initialFilter="all" ticketBasePath="/tickets"/>
    </div>
  )
}
