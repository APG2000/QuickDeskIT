import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, User, ArrowRight, Calendar } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { getUserById, type TicketHistoryFromAPI } from "@/Services/TicketService"
import { useRouter } from "@tanstack/react-router"

interface TicketHistoryV2Props {
  history: TicketHistoryFromAPI[]
}

function looksLikeId(value: string) {
  return value.includes("-")
}

const formatDate = (dateString: string | null) => {
  if (!dateString) return "N/A"
  return new Date(dateString).toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

const formatTime = (dateString: string | null) => {
  if (!dateString) return ""
  return new Date(dateString).toLocaleTimeString("pt-PT", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

const getChangeTypeConfig = (changeType: string) => {
  switch (changeType) {
    case "TICKET_CREATED":
      return {
        variant: "warning" as const,
        bg: "bg-yellow-50",
        border: "border-yellow-200",
        dot: "bg-yellow-500 ring-yellow-100",
        label: "Ticket Created",
      }
    case "TICKET_ASSIGNED":
      return {
        variant: "success" as const,
        bg: "bg-green-50",
        border: "border-green-200",
        dot: "bg-green-500 ring-green-100",
        label: "Ticket Assigned",
      }
    case "STATUS_CHANGED":
      return {
        variant: "secondary" as const,
        bg: "bg-blue-50",
        border: "border-blue-200",
        dot: "bg-blue-500 ring-blue-100",
        label: "Status Changed",
      }
    case "PRIORITY_CHANGED":
      return {
        variant: "default" as const,
        bg: "bg-orange-50",
        border: "border-orange-200",
        dot: "bg-orange-500 ring-orange-100",
        label: "Priority Changed",
      }
    default:
      return {
        variant: "default" as const,
        bg: "bg-gray-50",
        border: "border-gray-200",
        dot: "bg-gray-400 ring-gray-100",
        label: changeType.replace(/_/g, " "),
      }
  }
}

export default function TicketHistoryV2({ history }: TicketHistoryV2Props) {
  const [userNames, setUserNames] = useState<Record<string, string>>({})
  // useRef to track resolved IDs — prevents adding `userNames` as useEffect
  // dependency which caused an infinite re-render loop (resolve → setState → re-run effect → resolve again)
  const resolvedIdsRef = useRef<Set<string>>(new Set())
  const router = useRouter()

  useEffect(() => {
    async function resolveUsers() {
      const ids = new Set<string>()
      history.forEach((h) => {
        if (h.changedByName && looksLikeId(h.changedByName)) ids.add(h.changedByName)
        if (h.newValue && looksLikeId(h.newValue)) ids.add(h.newValue)
        if (h.oldValue && looksLikeId(h.oldValue)) ids.add(h.oldValue)
      })

      const newNames: Record<string, string> = {}

      for (const rawId of ids) {
        // Skip already-resolved IDs using the ref — avoids adding state as a dependency
        if (resolvedIdsRef.current.has(rawId)) continue
        resolvedIdsRef.current.add(rawId)

        try {
          const user = await getUserById(rawId)
          let fullName = rawId
          if (user) {
            if (user.firstName || user.lastName) {
              fullName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
            } else if (user.username) {
              fullName = user.username
            }
          }
          newNames[rawId] = fullName
        } catch (e) {
          console.error("Error fetching user", rawId, e)
        }
      }

      if (Object.keys(newNames).length > 0) {
        setUserNames((prev) => ({ ...prev, ...newNames }))
      }
    }

    void resolveUsers()
  }, [history]) // Only re-runs when history changes — not on every userNames update

  return (
    <div className="w-full h-full flex flex-col  rounded-xl p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 bg-orange-100 rounded-lg" aria-hidden="true">
            <Clock className="h-5 w-5 text-orange-600" />
          </div>
          {/* h2 instead of a styled div — correct heading hierarchy */}
          <h2 className="text-xl font-bold text-gray-900">Ticket History</h2>
        </div>
        <p className="text-sm text-gray-500 ml-12">
          Complete timeline of all changes and updates
        </p>
      </div>

      {history.length === 0 ? (
        <Card className="border border-gray-200 rounded-xl p-12 bg-white shadow-sm flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-flex p-4 bg-gray-100 rounded-full mb-4" aria-hidden="true">
              <Clock className="h-8 w-8 text-gray-400" />
            </div>
            <p className="text-gray-900 font-medium text-lg mb-1">No History Yet</p>
            <p className="text-gray-500 text-sm">Changes to this ticket will appear here</p>
          </div>
        </Card>
      ) : (
        // role="list" + role="listitem" provides semantic list structure for AT
        <div className="relative flex-1 overflow-auto" role="list" aria-label="Ticket history events">
          {/* Timeline line — decorative, hidden from AT */}
          <div
            className="absolute left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-orange-500 via-orange-300 to-orange-100"
            aria-hidden="true"
          />

          <div className="space-y-5 pb-4">
            {history.map((entry) => {
              const config = getChangeTypeConfig(entry.changeType)
              const changedByName = userNames[entry.changedByName] ?? entry.changedByName
              const newValueDisplay = entry.newValue && userNames[entry.newValue]
                ? userNames[entry.newValue]
                : entry.newValue
              const oldValueDisplay = entry.oldValue && userNames[entry.oldValue]
                ? userNames[entry.oldValue]
                : entry.oldValue

              return (
                <div key={entry.id} className="relative pl-16 group" role="listitem">
                  {/* Colored dot — aria-hidden; color info also conveyed by the badge text */}
                  <div
                    className={`absolute left-[19px] top-5 w-3 h-3 rounded-full ring-2 ring-white ${config.dot} group-hover:scale-125 transition-transform`}
                    aria-hidden="true"
                  />
                  {/* Connector line — decorative */}
                  <div
                    className="absolute left-[35px] top-[26px] w-9 h-0.5 bg-gradient-to-r from-orange-200 to-transparent"
                    aria-hidden="true"
                  />

                  <Card className={`border ${config.border} ${config.bg} rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow`}>
                    <div className="space-y-3">
                      {/* Header row: date + badge */}
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
                          <span className="text-sm font-semibold text-gray-900">
                            {formatDate(entry.changedAt)}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatTime(entry.changedAt)}
                          </span>
                        </div>
                        {/* Badge label is human-readable (not raw SNAKE_CASE) */}
                        <Badge variant={config.variant} className="text-xs font-medium">
                          {config.label}
                        </Badge>
                      </div>

                      {/* Value transition — previous → new with clear visual direction */}
                      {(oldValueDisplay || newValueDisplay) && (
                        <div className="bg-white/70 rounded-lg px-3 py-2.5 flex items-center gap-2 flex-wrap text-sm">
                          {oldValueDisplay && (
                            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded font-medium line-through decoration-gray-400">
                              {oldValueDisplay}
                            </span>
                          )}
                          {oldValueDisplay && newValueDisplay && (
                            <ArrowRight className="h-3.5 w-3.5 text-gray-400 shrink-0" aria-hidden="true" />
                          )}
                          {newValueDisplay && (
                            <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded font-medium">
                              {newValueDisplay}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Changed by — converted from <span onClick> to <button> for keyboard navigation */}
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 pt-1.5 border-t border-black/5">
                        <User className="h-3 w-3 text-orange-400 shrink-0" aria-hidden="true" />
                        <span>By</span>
                        {entry.changedBy ? (
                          <button
                            className="font-semibold text-gray-800 hover:text-orange-600 hover:underline transition-colors focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-1 rounded"
                            onClick={() =>
                              router.navigate({
                                to: "/admin/users/$userId",
                                params: { userId: entry.changedBy },
                              })
                            }
                            aria-label={`View profile of ${changedByName}`}
                          >
                            {changedByName}
                          </button>
                        ) : (
                          <span className="font-semibold text-gray-800">{changedByName}</span>
                        )}
                      </div>
                    </div>
                  </Card>
                </div>
              )
            })}
          </div>

          {/* End marker */}
          <div className="relative pl-16 pt-2" aria-hidden="true">
            <div className="absolute left-[18px] top-1 w-3 h-3 rounded-full bg-gray-300 ring-2 ring-white" />
            <span className="text-xs text-gray-400 font-medium">Beginning of history</span>
          </div>
        </div>
      )}
    </div>
  )
}