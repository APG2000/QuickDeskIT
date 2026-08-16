import { useState, type ChangeEvent } from "react"
import { useIsMobile } from "@/hooks/use-mobile"
import { Search, X, Filter, Ticket, ArrowUpDown } from "lucide-react"
import { useNavigate } from "@tanstack/react-router"
import { getStatusConfig, getPriorityConfig } from "@/consts/ticketColorsConfig"
import { statuses } from "@/enum/ticketStatusEnum"
import { toPascalCase } from "@/utils/camelCase"
import { type TicketFromAPI } from "@/Services/TicketService"
import { TicketPriorityEnum } from "@/enum/ticketPriorityEnum"
import useAuthStore from "@/Store/auth.store"
import { USER_ROLES } from "@/consts/userRolesConsts"

interface DataTableV2Props {
  title?: string
  data: TicketFromAPI[]
  initialFilter: string
  ticketBasePath?: string
}

const priorityOrder: Record<string, number> = {
  [TicketPriorityEnum.LOW]: 1,
  [TicketPriorityEnum.MEDIUM]: 2,
  [TicketPriorityEnum.HIGH]: 3,
  [TicketPriorityEnum.CRITICAL]: 4,
}

const getPriorityRank = (priority?: string) =>
  priority ? (priorityOrder[priority] ?? 0) : 0

const toMillis = (value?: string): number => {
  if (!value) return 0
  const d = new Date(value)
  const t = d.getTime()
  return Number.isNaN(t) ? 0 : t
}

type SortBy = "none" | "date" | "priority"

export function DataTableV2({
  title = "My Tickets",
  data,
  initialFilter,
  ticketBasePath = "/staff/tickets",
}: DataTableV2Props) {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<string>(initialFilter ?? "all")
  const [searchTerm, setSearchTerm] = useState("")
  const [sortBy, setSortBy] = useState<SortBy>("none")
  const { user } = useAuthStore()
  const isMobile = useIsMobile()

  const isUser = user!.role === USER_ROLES.USER

  const filteredData = data.filter((t: TicketFromAPI) => {
    const matchesFilter = filter === "all" || t.ticketStatus === filter
    const matchesSearch =
      t.id!.toString().toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.categoryName!.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.serviceName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.creatorName!.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesFilter && matchesSearch
  })

  const sortedData = [...filteredData].sort((a, b) => {
    if (sortBy === "date") return toMillis(b.createdAt) - toMillis(a.createdAt)
    if (sortBy === "priority") return getPriorityRank(b.ticketPriority) - getPriorityRank(a.ticketPriority)
    return 0
  })

  const sortOptions: { key: SortBy; label: string }[] = [
    { key: "date", label: "Date" },
    { key: "priority", label: "Priority" },
  ]

  /* ─── MOBILE ─────────────────────────────────────────────────────────── */
  if (isMobile) {
    return (
      <div className="min-h-screen py-25 border px-3 max-w-full mx-auto">
        {/* Header */}
        <div className="mb-4">
          <h1 className="text-2xl font-bold mb-3">{title}</h1>

          {/* Search */}
          <div className="relative mb-3">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search tickets..."
              value={searchTerm}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-9 py-2 border rounded-xl text-sm bg-background"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm("")} className="absolute right-3 top-2.5">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filters — horizontal scroll */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
            <Filter className="h-4 w-4 shrink-0 text-muted-foreground" />
            {statuses.map((status) => (
              <button
                key={status}
                onClick={() => setFilter(status)}
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  filter === status
                    ? "bg-orange-600 text-white shadow"
                    : "bg-muted text-foreground"
                }`}
              >
                {status === "all" ? "All" : toPascalCase(status)}
              </button>
            ))}
          </div>

          {/* Sort (ORG_WORKER only) */}
          {user?.role === USER_ROLES.ORG_WORKER && (
            <div className="flex items-center gap-2 mt-2 overflow-x-auto scrollbar-none">
              <ArrowUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              {sortOptions.map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setSortBy((prev) => (prev === opt.key ? "none" : opt.key))}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    sortBy === opt.key
                      ? "bg-orange-600 text-white shadow"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <p className="text-xs text-muted-foreground mt-2">
            {sortedData.length} ticket{sortedData.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Ticket list */}
        <div className="space-y-3">
          {sortedData.length === 0 ? (
            <div className="bg-background border rounded-2xl p-8 text-center shadow-md">
              <div className="text-4xl mb-3">🔍</div>
              <h3 className="text-base font-bold mb-1">No results found</h3>
              <p className="text-sm text-muted-foreground mb-3">
                {searchTerm
                  ? `No items match "${searchTerm}".`
                  : "No items for the selected filter."}
              </p>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="px-4 py-2 bg-orange-600 text-white rounded-xl text-sm font-semibold"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            sortedData.map((item) => {
              const statusConfig = getStatusConfig(item.ticketStatus)
              const priorityConfig = getPriorityConfig(item.ticketPriority)

              return (
                <div
                  key={item.id}
                  onClick={() => navigate({ to: `${ticketBasePath}/${item.id}` })}
                  className="bg-background border rounded-2xl shadow-sm p-4 cursor-pointer active:scale-[0.98] transition-all"
                >
                  {/* Top row: ticket id + badges */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <Ticket className="h-5 w-5 shrink-0 text-orange-600" />
                      <span className="font-bold text-sm">#{item.id}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {/* Priority badge */}
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                        style={{
                          color: priorityConfig.color,
                          backgroundColor: priorityConfig.bgColor,
                          border: `1px solid ${priorityConfig.color}40`,
                        }}
                      >
                        {typeof priorityConfig.icon === "string" ? (
                          <span>{priorityConfig.icon}</span>
                        ) : (
                          <priorityConfig.icon className="h-3 w-3" />
                        )}
                        {toPascalCase(item.ticketPriority)}
                      </span>
                      {/* Status badge */}
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                        style={{
                          color: statusConfig.color,
                          backgroundColor: statusConfig.bgColor,
                          border: `1px solid ${statusConfig.color}40`,
                        }}
                      >
                        <statusConfig.icon className="h-3 w-3" />
                        {toPascalCase(item.ticketStatus)}
                      </span>
                    </div>
                  </div>

                  {/* Service / Category */}
                  <p className="text-sm font-semibold text-foreground mb-0.5">
                    {item.serviceName} · {item.categoryName}
                  </p>

                  {/* Description */}
                  {item.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                      {item.description}
                    </p>
                  )}

                  {/* Footer: date + creator */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                    <span>{new Date(item.createdAt).toLocaleDateString("en-US")}</span>
                    {!isUser && <span>{item.creatorName}</span>}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    )
  }

  /* ─── DESKTOP ─────────────────────────────────────────────────────────── */
  return (
    <div className="min-h-screen py-20 p-5 max-w-7xl mx-auto">
      <div className="mx-auto">
        <div className="bg-background border backdrop-blur-lg rounded-2xl p-6 mb-6 shadow-lg">
          <h1 className="text-4xl font-bold mb-4">{title}</h1>

          <div className="relative mb-4">
            <Search className="absolute left-4 top-3.5 h-5 w-5" />
            <input
              type="text"
              placeholder="Search by ID, category, service, description or creator..."
              value={searchTerm}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-10 py-2.5 border dark:border-gray-50/20 rounded-lg bg-background"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm("")} className="absolute right-3 top-3 hover:cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <div className="flex items-center gap-3">
              <Filter className="h-5 w-5" />
              <span className="font-semibold">Filter by:</span>
            </div>
            <div className="flex gap-2 flex-wrap">
              {statuses.map((status) => (
                <button
                  key={status}
                  onClick={() => setFilter(status)}
                  className={`px-4 py-2 rounded-full font-medium hover:cursor-pointer ${
                    filter === status
                      ? "bg-orange-600 text-white shadow-lg"
                      : "bg-border text-foreground hover:bg-orange-600 dark:hover:bg-orange-600"
                  }`}
                >
                  {status === "all" ? "All" : toPascalCase(status)}
                </button>
              ))}
            </div>

            {user?.role === USER_ROLES.ORG_WORKER && (
              <div className="flex items-center gap-2 ml-12">
                <ArrowUpDown className="h-5 w-5" />
                <span className="font-semibold">Sort by:</span>
                <div className="flex gap-2 flex-wrap">
                  {sortOptions.map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => setSortBy((prev) => (prev === opt.key ? "none" : opt.key))}
                      className={`px-4 py-2 rounded-full font-medium transition-all cursor-pointer ${
                        sortBy === opt.key
                          ? "bg-orange-600 text-white shadow-lg shadow-orange-500/30"
                          : "bg-border text-foreground hover:bg-orange-600 dark:hover:bg-orange-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="ml-auto text-sm">
              {sortedData.length} ticket{sortedData.length !== 1 ? "s" : ""}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {sortedData.length === 0 ? (
            <div className="bg-background border backdrop-blur-lg rounded-2xl p-12 text-center shadow-lg">
              <div className="text-6xl mb-4">🔍</div>
              <h3 className="text-2xl font-bold mb-2">No results found</h3>
              <p className="mb-4">
                {searchTerm
                  ? `No items match the search "${searchTerm}".`
                  : "No items for the selected filter."}
              </p>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="mt-4 px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            sortedData.map((item) => {
              const statusConfig = getStatusConfig(item.ticketStatus)
              const priorityConfig = getPriorityConfig(item.ticketPriority)

              return (
                <div
                  key={item.id}
                  onClick={() => navigate({ to: `${ticketBasePath}/${item.id}` })}
                  className="bg-background w-full border hover:cursor-pointer rounded-2xl shadow-lg p-6 hover:scale-[1.02] transition-all cursor-pointer"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center w-full">
                    <div className={`${isUser ? "md:col-span-6" : "md:col-span-4"} flex gap-4`}>
                      <div className="p-3">
                        <Ticket className="h-10 w-10" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-xl font-bold mb-1">Ticket #{item.id}</h3>
                        <p className="text-sm text-foreground font-semibold">
                          {item.serviceName} | {item.categoryName}
                        </p>
                        <p className="text-xs text-foreground font-light line-clamp-2 mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="md:col-span-2 text-center">
                      <span className="font-bold mb-1 block">Created At</span>
                      <p className="font-light">
                        {new Date(item.createdAt).toLocaleDateString("en-US")}
                      </p>
                    </div>

                    {!isUser && (
                      <div className="md:col-span-2 text-center">
                        <span className="font-bold mb-1 block">Created by</span>
                        <p className="font-light">{item.creatorName}</p>
                      </div>
                    )}

                    <div className="md:col-span-2 flex flex-col items-center gap-1">
                      <span className="text-xs font-bold uppercase tracking-wide">Priority</span>
                      <span
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-semibold shadow-sm min-w-[130px] max-w-[130px]"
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
                        {toPascalCase(item.ticketPriority)}
                      </span>
                    </div>

                    <div className="md:col-span-2 flex flex-col items-center gap-1">
                      <span className="text-xs font-bold uppercase tracking-wide">Status</span>
                      <span
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-semibold shadow-sm min-w-[130px] max-w-[130px]"
                        style={{
                          color: statusConfig.color,
                          backgroundColor: statusConfig.bgColor,
                          border: `1px solid ${statusConfig.color}40`,
                        }}
                      >
                        <statusConfig.icon className="h-4 w-4" />
                        {toPascalCase(item.ticketStatus)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}