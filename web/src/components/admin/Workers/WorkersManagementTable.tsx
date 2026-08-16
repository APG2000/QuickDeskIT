// web/src/components/admin/Workers/WorkersManagementTable.tsx
//
// No useEffect. Pagination reset on search/pageSize change is handled by
// clamping the current page inside useMemo — no side-effect needed.

import { useMemo, useState } from "react"
import { useRouter, useNavigate } from "@tanstack/react-router"
import { Briefcase, Search, UserCog, Eye, CheckCircle, XCircle } from "lucide-react"
import {
  Card, CardContent, CardFooter, CardHeader, CardTitle,
} from "@/components/ui/card"
import { Button }  from "@/components/ui/button"
import { Input }   from "@/components/ui/input"
import { Badge }   from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { USER_ROLES } from "@/consts/userRolesConsts"
import type { WorkerWithSpecializations } from "@/types/workerProfile"
import { getWorkerStatus } from "@/types/workerProfile"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

// ── Types ─────────────────────────────────────────────────────────────────────

export type Worker = {
  id: string
  name: string
  email: string
  active: boolean
  role: string
}

type Props = {
  workers: Worker[]
  workerProfiles?: WorkerWithSpecializations[]
  onChangeRole: (worker: Worker) => void
  onViewProfile?: (workerId: string, workerName: string) => void
  profilesLoading?: boolean
}

// ── Sub-components ────────────────────────────────────────────────────────────

function WorkloadBar({ current, max }: { current: number; max: number | null }) {
  if (max === null || max === 0) {
    return <span className="text-xs text-muted-foreground">{current} tickets</span>
  }
  const pct       = Math.min(Math.round((current / max) * 100), 100)
  const color     = pct >= 90 ? "bg-red-500"    : pct >= 70 ? "bg-yellow-400"  : "bg-green-500"
  const textColor = pct >= 90 ? "text-red-700"  : pct >= 70 ? "text-yellow-700" : "text-green-700"
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-gray-200">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-medium tabular-nums ${textColor}`}>{current}/{max}</span>
    </div>
  )
}

function AvailabilityBadge({ profile }: { profile: WorkerWithSpecializations["profile"] }) {
  const { label, variant } = getWorkerStatus(profile)
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium
      ${variant === "available" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
      {variant === "available" ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
      {label}
    </span>
  )
}

function SpecializationTags({ specs }: { specs: WorkerWithSpecializations["specializations"] }) {
  if (specs.length === 0) return <span className="text-xs text-muted-foreground italic">None</span>
  const visible   = specs.slice(0, 2)
  const remaining = specs.length - visible.length
  return (
    <div className="flex flex-wrap gap-1">
      {visible.map((s) => (
        <span key={s.id}
          className="rounded-full border border-border bg-blue-50 px-2 py-0.5 text-sm font-medium text-foreground">
          {s.categoryName}
        </span>
      ))}
      {remaining > 0 && (
        <span className="rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-xs font-medium text-foreground">
          +{remaining}
        </span>
      )}
    </div>
  )
}

// ── Main table ────────────────────────────────────────────────────────────────

export function WorkersManagementTable({
  workers,
  workerProfiles = [],
  onChangeRole,
  onViewProfile,
  profilesLoading = false,
}: Props) {
  const router   = useRouter()
  const navigate = useNavigate()

  const [search, setSearch]     = useState("")
  const [page, setPage]         = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const profileIndex = useMemo(() => {
    const map = new Map<string, WorkerWithSpecializations>()
    for (const p of workerProfiles) map.set(p.profile.workerID, p)
    return map
  }, [workerProfiles])

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim()
    return (Array.isArray(workers) ? workers : []).filter(
      (w) =>
        w.role === USER_ROLES.ORG_WORKER &&
        (!term || w.name.toLowerCase().includes(term) || w.email.toLowerCase().includes(term))
    )
  }, [workers, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage   = Math.min(page, totalPages)
  const pageItems  = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const hasProfileData = workerProfiles.length > 0 || profilesLoading

  return (
    <Card className="rounded-xl shadow-2xl h-full w-full p-6 flex-col ">
      <CardHeader className="border-b border-gray-100">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CardTitle className="flex items-center gap-3 text-lg font-semibold text-gray-900">
            <div className="rounded-lg bg-blue-500 p-2">
              <Briefcase className="h-5 w-5 text-white" />
            </div>
            <span>Organization Technicians</span>
            <Badge variant="secondary" className="ml-2 bg-blue-200 text-blue-800">
              {filtered.length}
            </Badge>
          </CardTitle>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              className="pl-10 md:w-[260px] border-gray-200"
              placeholder="Search technicians..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {pageItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="p-4 bg-blue-100 rounded-full">
              <Briefcase className="h-8 w-8 text-blue-400" />
            </div>
            <p className="text-gray-900 font-medium">No workers found</p>
            <p className="text-sm text-gray-500">
              {search ? "Try adjusting your search" : "Add workers to manage your team"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead className="font-bold text-foreground ">Name</TableHead>
                  <TableHead className="font-bold text-foreground">Email</TableHead>
                  <TableHead className="font-bold text-foreground">Active</TableHead>
                  {hasProfileData && <>
                    <TableHead className="font-bold text-foreground">Availability</TableHead>
                    <TableHead className="font-bold text-foreground">Workload</TableHead>
                    <TableHead className="font-bold text-foreground">Specializations</TableHead>
                  </>}
                  <TableHead className="font-bold text-foregroun text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageItems.map((worker) => {
                  const profile = profileIndex.get(worker.id)
                  return (
                    <TableRow key={worker.id} className="cursor-pointer transition-colors hover:bg-orange-200"
                      onClick={() => router.navigate({ to: "/admin/users/$userId", params: { userId: worker.id } })}

                    >

                      <TableCell className="font-medium ">
                        <button type="button"
                          onClick={() => router.navigate({ to: "/admin/users/$userId", params: { userId: worker.id } })}
                          className="text-left  font-bold  text-sm text-foreground cursor-pointer hover:text-blue-600 hover:text-xl transition-colors ">
                          {worker.name}
                        </button>
                      </TableCell>

                      <TableCell className="text-gray-600">{worker.email}</TableCell>

                      <TableCell>
                        {worker.active
                          ? <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">Active</span>
                          : <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">Inactive</span>
                        }
                      </TableCell>

                      {hasProfileData && <>
                        <TableCell>
                          {profilesLoading
                            ? <span className="text-xs text-muted-foreground">Loading...</span>
                            : profile
                              ? <AvailabilityBadge profile={profile.profile} />
                              : <span className="text-xs text-muted-foreground italic">No profile</span>
                          }
                        </TableCell>
                        <TableCell>
                          {profilesLoading
                            ? <span className="text-xs text-muted-foreground">—</span>
                            : profile
                              ? <WorkloadBar current={profile.currentWorkload} max={profile.profile.maxWorkload} />
                              : <span className="text-xs text-muted-foreground">—</span>
                          }
                        </TableCell>
                        <TableCell>
                          {profilesLoading
                            ? <span className="text-xs text-muted-foreground">—</span>
                            : profile
                              ? <SpecializationTags specs={profile.specializations} />
                              : <span className="text-xs text-muted-foreground">—</span>
                          }
                        </TableCell>
                      </>}

                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                        {onViewProfile && (
                          <TooltipProvider>
                            <Tooltip delayDuration={400} disableHoverableContent>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Manage availability and specializations for ${worker.name}`}
                                  onClick={e => {
                                    e.stopPropagation();
                                    onViewProfile(worker.id, worker.name);
                                  }}
                                  className="h-8 px-2 bg-foreground text-white hover:text-green-700 hover:scale-120 cursor-pointer"
                                >
                                  <Briefcase className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent side="bottom">
                                Manage Availability & Specializations
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}

                        <TooltipProvider>
                          <Tooltip delayDuration={400} disableHoverableContent>
                            <TooltipTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`View details for ${worker.name}`}
                                onClick={e => {
                                  e.stopPropagation();
                                  navigate({
                                    to: "/admin/users/$userId",
                                    params: { userId: worker.id },
                                  });
                                }}
                                className="h-8 px-2 bg-foreground text-white hover:text-blue-700 hover:scale-120 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">
                              View User Profile
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>

                        <TooltipProvider>
                          <Tooltip delayDuration={400} disableHoverableContent>
                            <TooltipTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Change role for ${worker.name}`}
                                onClick={e => {
                                  e.stopPropagation();
                                  onChangeRole(worker);
                                }}
                                className="h-8 px-2 bg-foreground text-white hover:text-purple-700 hover:scale-120 cursor-pointer"
                              >
                                <UserCog className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">
                              Change User Role
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {pageItems.length > 0 && (
        <CardFooter className="border-t border-gray-100 px-6 py-4 flex items-center justify-between mt-auto">
          <span className="text-sm text-gray-600">
            Page <span className="font-semibold">{safePage}</span> of{" "}
            <span className="font-semibold">{totalPages}</span>
            {" • "}
            <span className="font-semibold">{filtered.length}</span>{" "}
            worker{filtered.length !== 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-3">
            <Select value={String(pageSize)}
              onValueChange={(v) => { setPageSize(Number(v)); setPage(1) }}>
              <SelectTrigger className="w-[110px] border-gray-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5 / page</SelectItem>
                <SelectItem value="10">10 / page</SelectItem>
                <SelectItem value="20">20 / page</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline"
              disabled={safePage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Previous
            </Button>
            <Button size="sm" variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  )
}