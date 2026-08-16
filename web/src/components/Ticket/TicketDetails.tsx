import { CardTitle } from "@/components/ui/card"
import useAuthStore from "@/Store/auth.store"
import { getPriorityConfig, getStatusConfig } from "@/consts/ticketColorsConfig"
import { USER_ROLES } from "@/consts/userRolesConsts"
import { toPascalCase } from "@/utils/camelCase"
import { Star } from "lucide-react"
import type { TicketRatingFromAPI } from "@/Services/TicketRatingService"

interface TicketDetailsProps {
  categoria?: string
  prioridade: string
  createdAt: string
  assignedTo: string | null
  creatorName?: string
  ticketStatus: string
  ticketId: number
  existingRating?: TicketRatingFromAPI | null
}

const formatCreatedAt = (date: string) => {
  const d = new Date(date)
  return d.toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function TicketDetails({
  ticketId,
  categoria,
  prioridade,
  createdAt,
  assignedTo,
  creatorName,
  ticketStatus,
  existingRating,
}: TicketDetailsProps) {
  const { user } = useAuthStore()
  const priorityConfig = getPriorityConfig(prioridade)
  const statusConfig = getStatusConfig(ticketStatus)

  return (
    <div className="flex flex-col border-b">
      <CardTitle className="text-lg font-bold mb-2 px-4 pt-4">
        TICKET #{ticketId} DETAILS
      </CardTitle>
      <div className="px-4 pb-4 flex flex-col gap-3">

        {/* Status */}
        <div className="flex flex-row items-center justify-between w-full">
          <span className="text-lg font-medium">Status</span>
          <span
            className="inline-flex items-center gap-1.5 px-4 rounded-lg font-semibold shadow-sm"
            style={{
              color: statusConfig.color,
              backgroundColor: statusConfig.bgColor,
              border: `1px solid ${statusConfig.color}40`,
            }}
          >
            {typeof statusConfig.icon === "string" ? (
              <span className="text-base">{statusConfig.icon}</span>
            ) : (
              <statusConfig.icon className="h-4 w-4" />
            )}
            {toPascalCase(ticketStatus)}
          </span>
        </div>

        {/* Category */}
        <div className="flex flex-row items-center justify-between w-full">
          <span className="text-lg font-medium">Category</span>
          <span className="text-foreground font-light" title={categoria}>
            {categoria && categoria.length > 20 ? `${categoria.substring(0, 20)}...` : categoria}
          </span>
        </div>

        {/* Priority — staff only */}
        {user!.role !== USER_ROLES.USER && (
          <div className="flex flex-row items-center justify-between w-full">
            <span className="text-lg font-medium">Priority</span>
            <span
              className="inline-flex items-center gap-1.5 px-4 rounded-lg font-semibold shadow-sm"
              style={{
                color: priorityConfig.color,
                backgroundColor: priorityConfig.bgColor,
                border: `1px solid ${priorityConfig.color}40`,
              }}
            >
              {typeof priorityConfig.icon === "string" ? (
                <span className="text-base">{priorityConfig.icon}</span>
              ) : (
                <priorityConfig.icon className="h-4 w-4" />
              )}
              {prioridade}
            </span>
          </div>
        )}

        {/* Created at */}
        <div className="flex flex-row items-center justify-between w-full">
          <span className="text-lg font-medium">Created at</span>
          <span className="text-foreground font-light">{formatCreatedAt(createdAt)}</span>
        </div>

        {/* Created by — staff only */}
        {user!.role !== USER_ROLES.USER && creatorName && (
          <div className="flex flex-row items-center justify-between w-full">
            <span className="text-lg font-medium">Created by</span>
            <span className="text-foreground font-light">{creatorName.toUpperCase()}</span>
          </div>
        )}

        {/* Assigned to */}
        <div className="flex flex-row items-center justify-between w-full">
          <span className="text-lg font-medium">Assigned to</span>
          <span className="text-foreground font-light">
            {assignedTo ? assignedTo.toUpperCase() : "Unassigned"}
          </span>
        </div>

        {/* Rating — only when a rating has been submitted */}
        {existingRating && (
          <div className="flex flex-row items-center justify-between w-full">
            <span className="text-lg font-medium">Rating</span>
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, index) => {
                const star = index + 1
                const isFilled = star <= existingRating.rating
                return (
                  <Star
                    key={star}
                    className={
                      isFilled
                        ? "h-5 w-5 fill-yellow-400 text-yellow-400"
                        : "h-5 w-5 fill-none text-gray-300 dark:text-gray-600"
                    }
                    aria-hidden="true"
                  />
                )
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}