import { Star } from "lucide-react"
import { Link } from "@tanstack/react-router"

type RatingListItemProps = {
  ticketId: number
  rating: number
  description: string | null
  createdAt: string
  category: string
  serviceName: string
  creatorName: string
  technicianName: string
  ticketCreatedAt: string
  ticketResolvedAt: string
}

function calculateDuration(createdAt: string, resolvedAt: string): string {
  const created = new Date(createdAt)
  const resolved = new Date(resolvedAt)
  const diffMs = resolved.getTime() - created.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  if (diffDays > 0) {
    return `${diffDays} day${diffDays > 1 ? 's' : ''} and ${diffHours} hour${diffHours > 1 ? 's' : ''}`
  }
  return `${diffHours} hour${diffHours > 1 ? 's' : ''}`
}

export function RatingListItem({ ticketId, rating, description, createdAt, category, serviceName, creatorName, technicianName, ticketCreatedAt, ticketResolvedAt }: RatingListItemProps) {
  const duration = calculateDuration(ticketCreatedAt, ticketResolvedAt)
  return (
    <Link to={`/admin/tickets/${ticketId}`} className="block">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-orange-600">
                Ticket #{ticketId}
              </span>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
                {serviceName}
              </span>
              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-600">
                {category}
              </span>
              <div className="text-sm font-semibold text-gray-600">{new Date(createdAt).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" })}</div>
            </div>

            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={
                    star <= rating
                      ? "h-4 w-4 text-amber-400"
                      : "h-4 w-4 text-gray-300"
                  }
                  fill={star <= rating ? "currentColor" : "none"}
                />
              ))}
              <span className="text-sm text-gray-500">{rating}/5</span>
            </div>

            <p className="text-sm leading-6 text-gray-700">
              {description || "No comment was provided for this rating."}
            </p>

            <div className="text-sm text-gray-600">
              <div><strong>Created by:</strong> {creatorName}</div>
              <div><strong>Technician:</strong> {technicianName}</div>
            </div>
          </div>

          <div className="mt-4 min-w-[200px] rounded-2xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-600">
            <div className="font-semibold text-gray-900">Rating details</div>
            <div className="mt-2 space-y-1 text-xs text-gray-500">
              <div>Rating submitted: {new Date(createdAt).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" })}</div>
              <div>Ticket created: {new Date(ticketCreatedAt).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" })}</div>
              <div>Resolution time: {duration}</div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  )
}
