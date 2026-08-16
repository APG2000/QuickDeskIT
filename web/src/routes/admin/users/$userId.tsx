import { useState } from "react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import {
  Mail, Eye, Users, Calendar,
  CheckCircle, XCircle, Settings,
} from "lucide-react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  getUserById, getTicketsByWorkerId, getTicketsByUser,
  type UserFromAPI, type TicketFromAPI,
} from "@/Services/TicketService"
import { getAllWorkersWithSpecializations } from "@/Services/WorkerSpecializationService"
import { WorkerProfileModal } from "@/components/admin/Workers/WorkerProfileModal"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { USER_ROLES } from "@/consts/userRolesConsts"
import { getPriorityConfig, getStatusConfig } from "@/consts/ticketColorsConfig"
import type { WorkerWithSpecializations } from "@/types/workerProfile"
import { getWorkerStatus } from "@/types/workerProfile"
import ProfilePic from "@/components/ProfilePic"
import { get_profile_picture } from "@/Services/UserServices"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { toPascalCase } from "@/utils/camelCase"
import ErrorModal from "@/components/common/ErrorModal"
import { getWorkerRatingSummary } from "@/Services/TicketRatingService"
import { StarRating } from "@/components/StarRating"
export const Route = createFileRoute("/admin/users/$userId")({
  component: UserDetailsPage,
})

const ORG_ID = 1

function fmtDateTime(iso?: string | null) {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("pt-PT", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  })
}

function fmtDate(iso: string | null | undefined) {
  if (!iso) return ""
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`
}


function UserDetailsPage() {
  const { userId } = Route.useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // ── UI state ─────────────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false)

  const hideTicketsRoles = [USER_ROLES.ORG_ADMIN, "QUICK_DESK_ADMIN"]

  // ── Queries ───────────────────────────────────────────────────────────────────
  const { data: userData, isLoading: userLoading ,isError: userError} = useQuery<UserFromAPI | null>({
    queryKey: ["userData", userId],
    queryFn: () => getUserById(userId),
  })

  const isWorker = userData?.role === USER_ROLES.ORG_WORKER

  const { data: ticketsData = [], isLoading: ticketsLoading } = useQuery<TicketFromAPI[]>({
    queryKey: ["ticketsData", userId, userData?.role],
    queryFn: () => {
      if (userData?.role === USER_ROLES.ORG_WORKER) return getTicketsByWorkerId(userData.userID)
      if (userData?.role === USER_ROLES.USER) return getTicketsByUser(userData.userID)
      return Promise.resolve([])
    },
    enabled: !!userData,
  })

  const { data: workerProfiles = [] } = useQuery<WorkerWithSpecializations[]>({
    queryKey: ["workerProfiles", ORG_ID],
    queryFn: () => getAllWorkersWithSpecializations(ORG_ID),
    enabled: isWorker,
  })

  const { data: ratingSummary } = useQuery({
    queryKey: ["workerRatingSummary", userId],
    queryFn: () => getWorkerRatingSummary(userId),
    enabled: isWorker,
  })

  const { data: profilePicUrl, isError, isLoading: isProfilepicLoading } = useQuery({
    queryKey: ["profilepic", userData?.userID],
    queryFn: () => get_profile_picture(userData!.userID),
    enabled: !!userData?.userID,
  })

  // ── Handlers ──────────────────────────────────────────────────────────────────
  const handleProfileSaved = () => {
    queryClient.invalidateQueries({ queryKey: ["workerProfiles", ORG_ID] })
    queryClient.invalidateQueries({ queryKey: ["workerProfile", userId] })
  }

  // ── Guards (AFTER all hooks) ──────────────────────────────────────────────────
  if (userLoading || ticketsLoading) {
    return <div className="p-6 text-gray-500">Loading user…</div>
  }
  if (userError) {
    return (
      <ErrorModal
        message="Failed to load user data. Please try again later."
        onClose={() => navigate({
                          to: "/admin/organization/users",
                        })}
        title="User not found"
        closeLabel="Back to users"
      />
    )
  }
  if (!userData) {
    return (
      <ErrorModal
        message="The requested user could not be found."
        onClose={() => navigate({
                          to: "/admin/organization",
                        })}
        title="User not found"
        closeLabel="Back to users"
      />
    )
  }


  // ── Derived values ────────────────────────────────────────────────────────────
  const fullName = `${userData?.firstName ?? ""} ${userData?.lastName ?? ""}`.trim()
  const ticketsTitle = isWorker ? "Tickets assigned to this user" : "Tickets created by this user"
  const imageSrc = profilePicUrl || null

  const workerData = isWorker
    ? workerProfiles.find((p) => String(p.profile.workerID) === userId)
    : undefined

  const profile = workerData?.profile
  const specializations = workerData?.specializations ?? []
  const currentWorkload = workerData?.currentWorkload ?? 0
  const wMax = profile?.maxWorkload ?? 0
  const wPct = wMax > 0 ? Math.min(Math.round((currentWorkload / wMax) * 100), 100) : 0
  const barColor = wPct >= 90 ? "bg-red-500" : wPct >= 70 ? "bg-yellow-500" : "bg-green-500"
  const status = profile ? getWorkerStatus(profile) : undefined

  return (
    <Card className="p-6 flex flex-col gap-6 w-full h-full overflow-auto">
      {isWorker && (
        <CardHeader className="flex items-end justify-end">
          <Button
            variant="outline"
            onClick={() => setModalOpen(true)}
            aria-label="Edit worker profile"
            title="Edit worker profile"
            className="cursor-pointer bg-foreground text-background hover:bg-muted hover:text-orange-500"
          >
            <Settings className="h-3.5 w-3.5 mr-1" />
            Edit
          </Button>
        </CardHeader>
      )}

      <CardContent className="flex gap-4 items-center flex-col rounded-lg p-4 w-full">
        <div className="flex gap-4 items-end flex-row rounded-lg p-4 w-full">
          {isProfilepicLoading ? (
            <div className="bg-foreground relative rounded-2xl w-65 h-65 flex items-center justify-center border border-border animate-pulse" />
          ) : (
            <div>
              <ProfilePic
                imageSrc={imageSrc}
                isError={isError}
              />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-semibold">{fullName || userData.username}</h1>
            <p className="text-gray-600">@{userData?.username}</p>
            <div className="flex items-center gap-2 text-sm text-gray-500 mt-1">
              <Mail size={14} />{userData?.email}
            </div>
            <div className="mt-1 text-xs text-gray-400">{userData?.role}</div>
          </div>

          {isWorker && workerData && (
            <div className="flex flex-col gap-4 items-center justify-around">
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-5 space-y-3">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Availability</p>
                <Badge
                  variant="secondary"
                  className={
                    status?.variant === "available"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }
                >
                  {status?.variant === "available"
                    ? <><CheckCircle className="h-3 w-3 mr-1 inline" />{status?.label}</>
                    : <><XCircle className="h-3 w-3 mr-1 inline" />{status?.label}</>}
                </Badge>

                {!profile?.available && profile?.unavailableUntil && (
                  <p className="text-xs text-muted-foreground">
                    Returns: {fmtDate(profile.unavailableUntil)}
                  </p>
                )}

                {ratingSummary && ratingSummary.average_rating !== null && (
                  <div className="rounded-lg bg-gray-50 border border-gray-200 p-5 space-y-3">
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Average Rating</p>
                    <StarRating rating={ratingSummary.average_rating} total={ratingSummary.total_ratings} />
                  </div>
                )}

                <div className="flex justify-between gap-2">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Workload</p>
                  <span className="text-xs font-semibold text-gray-700 tabular-nums">
                    {currentWorkload} / {wMax > 0 ? wMax : "∞"}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${wPct}%` }} />
                </div>
                <p className="text-xs text-gray-500">active tickets</p>
              </div>
            </div>
          )}
        </div>
        {isWorker && workerData && (
          <div className="flex flex-col w-full">
            <WorkerProfileModal
              isOpen={modalOpen}
              onClose={() => setModalOpen(false)}
              workerId={userId}
              workerName={fullName || userData.username}
              organizationId={ORG_ID}
              onSaved={handleProfileSaved}
            />

            <div className="border-2 border-orange-50 rounded-lg shadow p-6 max-h-2xl ">
              <div className="space-y-5 max-h-50 overflow-auto">
                <h1 className="text-xl font-bold text-foreground">
                  Specializations
                  <span className="ml-1.5 text-foreground font-extralight">({specializations.length})</span>
                </h1>
                {specializations.length === 0 ? (
                  <p className="text-sm text-gray-400 italic pl-6">No specializations defined.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pl-6">
                    {specializations.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-foreground"
                      >
                        {s.categoryName}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tickets */}
        {!hideTicketsRoles.includes(userData?.role || "") && (
          <div className="rounded-lg shadow p-6 w-full h-full">
            <h2 className="text-xl font-semibold mb-4">
              {ticketsTitle} ({ticketsData.length})
            </h2>

            {ticketsData.length === 0 ? (
              <p className="text-gray-500">No tickets found.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {ticketsData.map((ticket) => {
                  const statusCfg = getStatusConfig(ticket.ticketStatus)
                  const priorityCfg = getPriorityConfig(ticket.ticketPriority)
                  const IconStatus = statusCfg.icon
                  const IconPriority = priorityCfg.icon

                  return (
                    <div
                      key={ticket.id}
                      className="border border-gray-200 rounded-lg p-4 hover:shadow-lg hover:border-orange-300 transition-all cursor-pointer bg-white"
                      onClick={() =>
                        navigate({
                          to: "/admin/tickets/$ticketId",
                          params: { ticketId: String(ticket.id) },
                        })
                      }
                    >
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
                        <span className="font-mono text-sm font-bold text-orange-600">#{ticket.id}</span>
                        <Eye className="h-4 w-4 text-gray-400" />
                      </div>

                      <div className="flex flex-wrap gap-2 mb-3">
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                          style={{
                            color: statusCfg.color,
                            backgroundColor: statusCfg.bgColor,
                            border: `1px solid ${statusCfg.color}40`,
                          }}
                        >
                          {typeof IconStatus === "string" ? IconStatus : <IconStatus className="h-3 w-3" />}
                          {toPascalCase(ticket.ticketStatus)}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                          style={{
                            color: priorityCfg.color,
                            backgroundColor: priorityCfg.bgColor,
                            border: `1px solid ${priorityCfg.color}40`,
                          }}
                        >
                          {typeof IconPriority === "string" ? IconPriority : <IconPriority className="h-3 w-3" />}
                          {ticket.ticketPriority}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-gray-900 line-clamp-2 min-h-10">
                        {ticket.serviceName || ticket.categoryName || "No title"}
                      </p>

                      <div className="flex items-center gap-2 mt-2 text-sm text-gray-600">
                        <Users className="h-4 w-4 text-blue-600" />
                        {ticket.assignedWorkerName || "Unassigned"}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-gray-500 pt-2 mt-2 border-t border-gray-100">
                        <Calendar className="h-3 w-3" />
                        {fmtDateTime(ticket.createdAt)}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}