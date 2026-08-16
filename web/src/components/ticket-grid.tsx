import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Link } from "@tanstack/react-router"
import { Clock, Star } from "lucide-react"
import { type TicketFromAPI } from "@/Services/TicketService"
import {getStatusConfig,getPriorityConfig} from  "@/consts/ticketColorsConfig"
import { toPascalCase} from "@/utils/camelCase"
import { TicketStatusEnum } from "@/enum/ticketStatusEnum"
import { TicketPriorityEnum } from "@/enum/ticketPriorityEnum"
import { getTicketRating, type TicketRatingFromAPI } from "@/Services/TicketRatingService"
import { useQuery } from "@tanstack/react-query"
interface TicketGridProps {
  tickets: TicketFromAPI[]
}

function TicketCard({ ticket }: { ticket: TicketFromAPI }) {
  const statusConfig = getStatusConfig(ticket.ticketStatus)
  const priorityConfig = getPriorityConfig(ticket.ticketPriority)
  
  // Buscar rating apenas para tickets fechados
  const { data: existingRating } = useQuery({
    queryKey: ["ticketRating", ticket.id],
    queryFn: async () => await getTicketRating(ticket.id),
    enabled: ticket.ticketStatus === TicketStatusEnum.CLOSED,
  })

  return (
    <Link
      to={`/staff/tickets/${ticket.id}`}
      className="block group"
    >
      <Card className="cursor-pointer transition-all duration-300 ease-in-out border border-gray-200 rounded-xl h-full hover:shadow-lg hover:scale-[1.02] hover:border-orange-300 bg-white">
        <CardHeader className="pb-3">
          <div className="flex justify-between items-center gap-3">
            {/* Ticket ID + User com accent laranja */}
            <CardTitle className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <span className="text-orange-600">#{ticket.id}</span>
              <span className="text-gray-400">•</span>
              <span className="text-gray-700">{ticket.creatorName}</span>
            </CardTitle>

            <div className="flex flex-col items-end gap-1.5">
              {/* Status Badge */}
             <span
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold shadow-sm"
                style={{ 
                  color: statusConfig.color,
                  backgroundColor: statusConfig.bgColor,
                  border: `1px solid ${statusConfig.color}40`
                }}
              >
                <statusConfig.icon className="h-2 w-2" />
                {toPascalCase(ticket.ticketStatus)}
              </span>
              
              {/* Rating display para tickets fechados */}
              {ticket.ticketStatus === TicketStatusEnum.CLOSED && existingRating && (
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, index) => {
                    const star = index + 1
                    const isFilled = star <= existingRating.rating
                    return (
                      <Star
                        key={star}
                        className={
                          isFilled
                            ? "h-3.5 w-3.5 fill-yellow-400 text-yellow-400"
                            : "h-3.5 w-3.5 fill-none text-gray-300 dark:text-gray-600"
                        }
                        aria-hidden="true"
                      />
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-3 pt-0">
          {/* Descrição do serviço */}
          <p className="line-clamp-2 text-sm text-gray-600 leading-relaxed">
            {ticket.serviceName}
          </p>

          {/* Info row com ícones */}
          <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
           
            
            <div className="flex items-center gap-1.5 justify-around">
              <Clock className="h-3.5 w-3.5 text-orange-500" />
              <span>
                {new Date(ticket.createdAt).toLocaleDateString("pt-PT", {
                  day: "2-digit",
                  month: "2-digit",
                })}
              </span>
            </div>
             {/* Priority Badge */}
               <span
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold shadow-sm"
                style={{ 
                  color: priorityConfig.color,
                  backgroundColor: priorityConfig.bgColor,
                  border: `1px solid ${priorityConfig.color}40`
                }}
              >
                {typeof priorityConfig.icon === 'string' ? (
                  <span className="text-base">{priorityConfig.icon}</span>
                ) : (
                  <priorityConfig.icon className="h-2 w-2" />
                )}
                {toPascalCase(ticket.ticketPriority)}
              </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}


export function TicketGrid({ tickets }: TicketGridProps) {

  const priorityOrder: Record<string, number> = {
    [TicketPriorityEnum.LOW]: 4,
    [TicketPriorityEnum.MEDIUM]: 3,
    [TicketPriorityEnum.HIGH]: 2,
    [TicketPriorityEnum.CRITICAL]: 1,
  }

  const statusOrder: Record<string, number> = {
    [TicketStatusEnum.IN_PROGRESS]: 1,
    [TicketStatusEnum.REOPENED]: 2,
    [TicketStatusEnum.CLOSED]: 3,
  }

  
  const sortedTickets = [...tickets].sort((a, b) => {
    const statusA = statusOrder[a.ticketStatus] ?? 99
    const statusB = statusOrder[b.ticketStatus] ?? 99
    const statusDiff = statusA - statusB
    if (statusDiff !== 0) return statusDiff

    if (a.ticketStatus === TicketStatusEnum.IN_PROGRESS || a.ticketStatus === TicketStatusEnum.REOPENED) {
      const priorityDiff =
        priorityOrder[a.ticketPriority] - priorityOrder[b.ticketPriority]
      if (priorityDiff !== 0) return priorityDiff
    }

    return 0
  })


  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-6">
      {sortedTickets.map((ticket) => (
        <TicketCard key={ticket.id} ticket={ticket} />
      ))}
    </div>
  )
}