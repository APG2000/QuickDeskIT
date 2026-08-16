// web/src/components/admin/Workers/WorkerProfileModal.tsx
//
// TanStack Query v5 — onSuccess was removed in v5.
// Form state is always consistent with server data by splitting into two layers:
//
//   WorkerProfileModal  — owns queries + mutations, renders the Dialog shell
//   FormContent         — owns all form state, receives initialWorkerData as props
//                         key={String(profileQuery.dataUpdatedAt)} forces a remount
//                         whenever the server returns fresh data, re-initialising
//                         all useState values from the latest server state.
//
// This guarantees:
//   1. Form always reflects persisted values on open / re-open
//   2. "Save Changes" is disabled when nothing has changed (isDirty)
//   3. maxWorkload cannot be 0 — validated before submit
//   4. Saving with empty maxWorkload sends null (= no cap), never 0

import { useState, useMemo } from "react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Button }    from "@/components/ui/button"
import { Badge }     from "@/components/ui/badge"
import { Checkbox }  from "@/components/ui/checkbox"
import { Input }     from "@/components/ui/input"
import { Label }     from "@/components/ui/label"
import { Switch }    from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Skeleton }  from "@/components/ui/skeleton"
import {
  UserCog, Briefcase, Calendar, CheckCircle, XCircle,
  AlertCircle, ChevronRight, Search, Tag,
} from "lucide-react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getWorkerWithSpecializations, createWorkerProfile,
  updateWorkerAvailability, updateWorkerProfile, setWorkerSpecializations,
} from "@/Services/WorkerSpecializationService"
import { get_categories } from "@/Services/CategoryService"
import type { WorkerWithSpecializations } from "@/types/workerProfile"
import { getWorkerStatus } from "@/types/workerProfile"
import type { FullCategoryReponse } from "@/types/types"

// ── Props ─────────────────────────────────────────────────────────────────────

export interface WorkerProfileModalProps {
  isOpen: boolean
  onClose: () => void
  workerId: string
  workerName: string
  organizationId: number
  onSaved?: () => void
}

type Tab = "availability" | "specializations"

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return ""
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`
}

function allDescendants(node: FullCategoryReponse): number[] {
  const ids: number[] = []
  for (const c of node.children ?? []) { ids.push(c.id); ids.push(...allDescendants(c)) }
  return ids
}

function flatAll(cats: FullCategoryReponse[]): FullCategoryReponse[] {
  const out: FullCategoryReponse[] = []
  function walk(n: FullCategoryReponse) { out.push(n); (n.children ?? []).forEach(walk) }
  cats.forEach(walk)
  return out
}

// ── Confirmation screen ───────────────────────────────────────────────────────

function Confirmation({
  workerName, selectedCount, available, unavailableUntil, onClose,
}: {
  workerName: string; selectedCount: number; available: boolean
  unavailableUntil: string; onClose: () => void
}) {
  const untilLabel = !available && unavailableUntil
    ? fmtDate(new Date(unavailableUntil).toISOString()) : ""
  return (
    <div className="flex flex-col items-center gap-5 py-6 px-2">
      <div className="flex items-center justify-center w-16 h-16 rounded-full bg-green-100 border-4 border-green-200">
        <CheckCircle className="w-9 h-9 text-green-600" />
      </div>
      <div className="text-center">
        <h3 className="text-xl font-bold text-gray-900">Changes saved!</h3>
        <p className="text-sm text-gray-500 mt-1">Worker profile updated successfully.</p>
      </div>
      <div className="w-full rounded-lg border border-gray-200 bg-gray-50 divide-y">
        <SRow label="Worker">{workerName}</SRow>
        <SRow label="Availability">
          {available
            ? <span className="text-green-700 font-semibold flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" /> Available</span>
            : <span className="text-red-700 font-semibold flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" />
                {untilLabel ? `Unavailable until ${untilLabel}` : "Unavailable"}
              </span>}
        </SRow>
        <SRow label="Specializations">
          <span className="text-foreground font-semibold flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            {selectedCount} {selectedCount === 1 ? "category" : "categories"} assigned
          </span>
        </SRow>
      </div>
      <Button className="w-full bg-blue-500 hover:bg-blue-600" onClick={onClose}>Close</Button>
    </div>
  )
}

function SRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center px-4 py-3">
      <span className="text-sm font-medium text-gray-600">{label}</span>
      <span className="text-sm">{children}</span>
    </div>
  )
}

// ── Outer modal — owns queries, renders Dialog shell ──────────────────────────

export function WorkerProfileModal({
  isOpen, onClose, workerId, workerName, organizationId, onSaved,
}: WorkerProfileModalProps) {
  const queryClient = useQueryClient()

  // formKey is a stable integer for the current modal session.
  // It increments only when the modal is closed and reopened, so FormContent
  // remounts with fresh server data on next open — but NEVER during a session
  // (which would destroy the confirmation screen after save).
  const [formKey, setFormKey] = useState(0)

  // Flag: a save happened during this session — invalidate queries on close
  const [pendingInvalidation, setPendingInvalidation] = useState(false)

  // ── Query: worker profile + specializations ───────────────────────────────
  const profileQuery = useQuery<WorkerWithSpecializations>({
    queryKey: ["workerProfile", workerId],
    queryFn: () =>
      getWorkerWithSpecializations(workerId).catch(async (err) => {
        if (err?.status === 404) {
          await createWorkerProfile({ workerID: workerId, workerName, organizationID: organizationId })
          return getWorkerWithSpecializations(workerId)
        }
        throw err
      }),
    enabled: isOpen && !!workerId,
    // Do NOT refetch while the modal is open after a save — the confirmation
    // screen must remain visible until the user explicitly closes it.
    refetchOnWindowFocus: false,
  })

  // ── Query: category tree (cached 5 min) ───────────────────────────────────
  const categoriesQuery = useQuery<FullCategoryReponse[]>({
    queryKey: ["categories"],
    queryFn: () => get_categories() as Promise<FullCategoryReponse[]>,
    staleTime: 5 * 60 * 1000,
  })

  // Called by FormContent after mutation succeeds.
  // We do NOT invalidate here — that would retrigger a refetch, change
  // dataUpdatedAt, change the formKey, and unmount the confirmation screen.
  // Instead we flag pendingInvalidation and do it when the modal closes.
  const handleSaved = () => {
    setPendingInvalidation(true)
    onSaved?.()
  }

  const handleClose = () => {
    if (pendingInvalidation) {
      queryClient.invalidateQueries({ queryKey: ["workerProfile", workerId] })
      queryClient.invalidateQueries({ queryKey: ["workerProfiles"] })
      setPendingInvalidation(false)
    }
    // Increment so next open gets a fresh FormContent instance
    setFormKey((k) => k + 1)
    onClose()
  }

  const loading = profileQuery.isLoading || categoriesQuery.isLoading
  const loadError = profileQuery.isError || categoriesQuery.isError

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col w-full">
        {loading ? (
          <div className="space-y-4 py-8 px-2">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-4  w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : loadError ? (
          <div className="flex flex-col gap-4 py-8 px-2 items-center">
            <AlertCircle className="h-10 w-10 text-red-400" />
            <p className="text-sm text-red-600">Failed to load worker profile. Please close and try again.</p>
            <Button variant="outline" onClick={handleClose}>Close</Button>
          </div>
        ) : profileQuery.data && categoriesQuery.data ? (
          // key=formKey: stable integer that only increments when the modal
          // reopens. This is the critical fix — using dataUpdatedAt as the key
          // caused FormContent to remount whenever a refetch completed (e.g.
          // after save), destroying the confirmation screen mid-display.
          <FormContent
            key={formKey}
            workerName={workerName}
            workerId={workerId}
            initialData={profileQuery.data}
            categories={categoriesQuery.data}
            onClose={handleClose}
            onSaved={handleSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

// ── FormContent — owns all form state, initialised from server data ──────────
// Remounts via key whenever server data changes, guaranteeing consistency.

function FormContent({
  workerName, workerId, initialData, categories, onClose, onSaved,
}: {
  workerName: string
  workerId: string
  initialData: WorkerWithSpecializations
  categories: FullCategoryReponse[]
  onClose: () => void
  onSaved: () => void
}) {
  const queryClient = useQueryClient()

  // ── Form state — initialised ONCE from server data on mount ───────────────
  const initAvailable      = initialData.profile.available
  const initUnavailUntil   = initialData.profile.unavailableUntil?.slice(0, 10) ?? ""
  const initMaxWorkload    = initialData.profile.maxWorkload?.toString() ?? ""
  const initSelected       = new Set(initialData.specializations.map((s) => s.categoryID))

  const [available, setAvailable]               = useState(initAvailable)
  const [unavailableUntil, setUnavailableUntil] = useState(initUnavailUntil)
  const [maxWorkload, setMaxWorkload]           = useState(initMaxWorkload)
  const [selected, setSelected]                 = useState<Set<number>>(initSelected)

  // UI-only state
  const [tab, setTab]             = useState<Tab>("availability")
  const [search, setSearch]       = useState("")
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set())
  const [saved, setSaved]         = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  // ── Dirty check — disable Save when nothing changed ───────────────────────
  const isDirty = useMemo(() => {
    if (available !== initAvailable) return true
    if (unavailableUntil !== initUnavailUntil) return true
    if (maxWorkload !== initMaxWorkload) return true
    if (selected.size !== initSelected.size) return true
    for (const id of selected) { if (!initSelected.has(id)) return true }
    return false
  }, [available, unavailableUntil, maxWorkload, selected])

  // ── Mutation ──────────────────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: () =>
      Promise.all([
        updateWorkerAvailability(workerId, {
          available,
          unavailableUntil: !available && unavailableUntil
            ? new Date(unavailableUntil).toISOString() : null,
        }),
        updateWorkerProfile(workerId, {
          maxWorkload: maxWorkload ? parseInt(maxWorkload, 10) : null,
        }),
        setWorkerSpecializations(workerId, Array.from(selected)),
      ]),
    onSuccess: () => {
      setSaved(true)
      onSaved()
    },
  })

  // ── Validate + submit ──────────────────────────────────────────────────────
  const handleSave = () => {
    setValidationError(null)

    // maxWorkload cannot be 0 or negative
    if (maxWorkload !== "") {
      const n = parseInt(maxWorkload, 10)
      if (isNaN(n) || n <= 0) {
        setValidationError("Maximum active tickets must be a positive number, or leave empty for no limit.")
        return
      }
    }

    saveMutation.mutate()
  }

  // ── Category helpers ──────────────────────────────────────────────────────
  const toggleLeaf = (id: number) =>
    setSelected((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s })

  const toggleParent = (node: FullCategoryReponse) => {
    const desc = allDescendants(node)
    const allSel = desc.every((id) => selected.has(id)) && selected.has(node.id)
    setSelected((prev) => {
      const s = new Set(prev)
      if (allSel) { s.delete(node.id); desc.forEach((id) => s.delete(id)) }
      else        { s.add(node.id);    desc.forEach((id) => s.add(id)) }
      return s
    })
  }

  const toggleCollapse = (id: number) =>
    setCollapsed((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s })

  // ── Search ────────────────────────────────────────────────────────────────
  const matchingIds = useMemo<Set<number> | null>(() => {
    if (!search.trim()) return null
    const t = search.toLowerCase()
    return new Set(flatAll(categories).filter((c) => c.name.toLowerCase().includes(t)).map((c) => c.id))
  }, [search, categories])

  // ── Workload bar ──────────────────────────────────────────────────────────
  const wMax = initialData.profile.maxWorkload ?? 0
  const wCur = initialData.currentWorkload
  const wPct = wMax > 0 ? Math.min(Math.round((wCur / wMax) * 100), 100) : 0
  const barColor = wPct >= 90 ? "bg-red-500" : wPct >= 70 ? "bg-yellow-500" : "bg-green-500"
  const status = getWorkerStatus(initialData.profile)

  if (saved) {
    return (
      <Confirmation
        workerName={workerName}
        selectedCount={selected.size}
        available={available}
        unavailableUntil={unavailableUntil}
        onClose={onClose}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6 overflow-scroll">

    
   

      {/* Workload bar */}
      <div className="px-1">
        <div className="flex justify-between text-lg text-muted-foreground mb-1">
          <span className="text-foreground ">Workload capacity</span>
          <span className="font-medium">{wCur} / {wMax > 0 ? wMax : "∞"} active tickets</span>
        </div>
        <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
          <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${wPct}%` }} />
        </div>
      </div>

      {/* Specializations count */}
      <div className="flex items-center gap-2 px-1">
        <Tag className="h-5 w-5 text-foreground shrink-0" />
        <span className="text-sm text-muted-foreground">
          <span className="font-bold text-foreground">{selected.size}</span>{" "}
          <span className="text-lg ">
          {selected.size === 1 ? "category" : "categories"} assigned

          </span>
          {isDirty && <span className="ml-2 text-xs text-amber-600 font-medium">• unsaved changes</span>}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex border-b bg-gray-200 rounded-2xl p-1 ">
        {(["availability", "specializations"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors cursor-pointer ${
              tab === t
                ? "bg-white rounded-2xl text-foreground shadow-lg shadow-orange-400 "
                : "text-muted-foreground hover:text-foreground"}`}>
                  <span className="text-lg">
                       {t === "availability" ? "Availability" : "Specializations"}
                  </span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {tab === "availability" ? (
          <AvailabilityTab
            available={available}
            setAvailable={(v) => { setAvailable(v); if (v) setUnavailableUntil("") }}
            unavailableUntil={unavailableUntil}
            setUnavailableUntil={setUnavailableUntil}
            maxWorkload={maxWorkload}
            setMaxWorkload={setMaxWorkload}
          />
        ) : (
          <SpecializationsTab
            categories={categories} selected={selected}
            onToggleLeaf={toggleLeaf} onToggleParent={toggleParent}
            collapsed={collapsed} onToggleCollapse={toggleCollapse}
            search={search} onSearchChange={setSearch} matchingIds={matchingIds}
          />
        )}
      </div>

      {/* Validation error */}
      {validationError && (
        <div className="flex items-center gap-2 px-1 py-2 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
          <p className="text-sm text-red-700">{validationError}</p>
        </div>
      )}

      {/* Mutation error */}
      {saveMutation.isError && (
        <div className="flex items-center gap-2 px-1 py-2 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
          <p className="text-sm text-red-700">
            {saveMutation.error instanceof Error ? saveMutation.error.message : "Save failed. Please try again."}
          </p>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending} className="cursor-pointer">Cancel</Button>
        <Button
          onClick={handleSave}
          disabled={saveMutation.isPending || !isDirty}
          className={`bg-orange-500 cursor-pointer hover:bg-orange-600 ${!isDirty ? "opacity-50 cursor-not-allowed" : ""}`}
          title={!isDirty ? "No changes to save" : undefined}
        >
          {saveMutation.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </DialogFooter>
    </div>

  )
}

// ── Availability tab ──────────────────────────────────────────────────────────

function AvailabilityTab({
  available, setAvailable, unavailableUntil, setUnavailableUntil, maxWorkload, setMaxWorkload,
}: {
  available: boolean; setAvailable: (v: boolean) => void
  unavailableUntil: string; setUnavailableUntil: (v: string) => void
  maxWorkload: string; setMaxWorkload: (v: string) => void
}) {
  return (
    <div className="space-y-6 px-1">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label className="text-base font-medium flex items-center gap-2">
            <Calendar className="h-5 w-5 text-foreground" />
            Available for ticket assignment
          </Label>
          <p className="text-sm text-muted-foreground mt-1">
            When disabled, this technician is excluded from auto-assignment.
          </p>
        </div>
        <Switch checked={available} onCheckedChange={setAvailable} />
      </div>

      <Separator />

      <div className={`space-y-2 transition-opacity ${available ? "opacity-40 pointer-events-none" : ""}`}>
        <Label htmlFor="unavail" className="font-medium">
          Unavailable until <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        <p className="text-sm text-muted-foreground">
          The system will automatically re-include this technician on this date.
        </p>
        <div className="flex items-center gap-3">
          <Input id="unavail" type="date" value={unavailableUntil}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setUnavailableUntil(e.target.value)}
            disabled={available} className="w-48" />
          {unavailableUntil && !available && (
            <span className="text-sm text-muted-foreground bg-gray-100 px-3 py-1.5 rounded border border-gray-200 font-mono">
              {fmtDate(new Date(unavailableUntil).toISOString())}
            </span>
          )}
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label htmlFor="maxw" className="font-medium flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-foreground" />
          Maximum active tickets
        </Label>
        <p className="text-sm text-muted-foreground">
          Auto-assignment skips this technician when they reach this limit.
          Must be a positive number. Leave empty for no limit.
        </p>
        <Input id="maxw" type="number" min={1} max={100} placeholder="e.g. 20"
          value={maxWorkload}
          onChange={(e) => {
            // Block 0 from being typed
            const val = e.target.value
            if (val === "0") return
            setMaxWorkload(val)
          }}
          className="w-32" />
      </div>
    </div>
  )
}

// ── Specializations tab ───────────────────────────────────────────────────────

function SpecializationsTab({
  categories, selected, onToggleLeaf, onToggleParent,
  collapsed, onToggleCollapse, search, onSearchChange, matchingIds,
}: {
  categories: FullCategoryReponse[]
  selected: Set<number>
  onToggleLeaf: (id: number) => void
  onToggleParent: (node: FullCategoryReponse) => void
  collapsed: Set<number>
  onToggleCollapse: (id: number) => void
  search: string
  onSearchChange: (v: string) => void
  matchingIds: Set<number> | null
}) {
  const roots = categories.filter((c) => c.parentID === null)
  const isSearching = search.trim().length > 0

  return (
    <div className="flex flex-col gap-3 px-1">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
        <Input className="pl-9 border-gray-200" placeholder="Search categories..."
          value={search} onChange={(e) => onSearchChange(e.target.value)} />
        {isSearching && (
          <button onClick={() => onSearchChange("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground">
            Clear
          </button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Selecting a parent category automatically selects all its sub-categories.
        The algorithm matches the exact category first, then climbs the hierarchy.
      </p>
      {roots.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No categories available.</p>
      ) : (
        <div className="space-y-0.5">
          {roots.map((r) => (
            <CategoryNode key={r.id} node={r}
              selected={selected} onToggleLeaf={onToggleLeaf} onToggleParent={onToggleParent}
              collapsed={collapsed} onToggleCollapse={onToggleCollapse}
              depth={0} matchingIds={matchingIds} isSearching={isSearching} />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Recursive category node ───────────────────────────────────────────────────

function CategoryNode({
  node, selected, onToggleLeaf, onToggleParent,
  collapsed, onToggleCollapse, depth, matchingIds, isSearching,
}: {
  node: FullCategoryReponse
  selected: Set<number>
  onToggleLeaf: (id: number) => void
  onToggleParent: (node: FullCategoryReponse) => void
  collapsed: Set<number>
  onToggleCollapse: (id: number) => void
  depth: number
  matchingIds: Set<number> | null
  isSearching: boolean
}) {
  const children    = node.children ?? []
  const isParent    = children.length > 0
  const isCollapsed = collapsed.has(node.id) && !isSearching
  const descIds     = allDescendants(node)
  const selectedDesc = descIds.filter((id) => selected.has(id)).length
  const allSel      = descIds.length > 0 && descIds.every((id) => selected.has(id)) && selected.has(node.id)
  const someSel     = (selectedDesc > 0 || selected.has(node.id)) && !allSel

  if (isSearching && matchingIds) {
    if (!matchingIds.has(node.id) && !descIds.some((id) => matchingIds.has(id))) return null
  }

  const isHighlighted = isSearching && matchingIds?.has(node.id)

  return (
    <div style={{ paddingLeft: depth * 20 }}>
      <div className={`flex items-center gap-2 py-1.5 px-2 rounded transition-colors
        ${isHighlighted ? "bg-orange-100/50" : "hover:bg-muted/40"}`}>
        {isParent ? (
          <button type="button" onClick={() => onToggleCollapse(node.id)}
            className="text-muted-foreground hover:text-foreground shrink-0"
            aria-label={isCollapsed ? "Expand" : "Collapse"}>
            <ChevronRight className={`h-5 w-5 transition-transform duration-150 ${isCollapsed ? "" : "rotate-90"}`} />
          </button>
        ) : <span className="w-4 shrink-0" />}

        <Checkbox id={`cat-${node.id}`}
          checked={isParent ? allSel : selected.has(node.id)}
          data-state={isParent && someSel ? "indeterminate" : undefined}
          className={isParent && someSel ? "opacity-60" : ""}
          onCheckedChange={() => isParent ? onToggleParent(node) : onToggleLeaf(node.id)} />

        <label htmlFor={`cat-${node.id}`}
          onClick={() => isParent ? onToggleParent(node) : onToggleLeaf(node.id)}
          className={`flex-1 cursor-pointer text-sm select-none
            ${isParent ? "font-semibold" : "font-normal"}
            ${isHighlighted ? "text-foreground" : "text-gray-800"}`}>
          {node.name}
        </label>

        {isParent && (
          <span className={`text-xs ml-auto shrink-0 tabular-nums
            ${selectedDesc > 0 ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
            {selectedDesc}/{descIds.length}
          </span>
        )}
      </div>

      {!isCollapsed && isParent && children.map((child) => (
        <CategoryNode key={child.id} node={child}
          selected={selected} onToggleLeaf={onToggleLeaf} onToggleParent={onToggleParent}
          collapsed={collapsed} onToggleCollapse={onToggleCollapse}
          depth={depth + 1} matchingIds={matchingIds} isSearching={isSearching} />
      ))}
    </div>
  )
}