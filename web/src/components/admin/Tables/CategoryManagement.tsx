import { useMemo, useState, useEffect } from "react"
import { Search, Wrench, Trash2 } from "lucide-react"

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"

import { delete_category } from "@/Services/CategoryService"
import { getPriorityConfig } from "@/consts/ticketColorsConfig"
import { TicketPriorityEnum } from "@/enum/ticketPriorityEnum"

/* -------------------------------------------------------------------------- */
/*                                    Types                                   */
/* -------------------------------------------------------------------------- */

export type Category = {
  id: number
  serviceID: number
  parentID?: number | null
  name: string
  description?: string | null
  defaultTicketPriority: TicketPriorityEnum
  children?: Category[]
}

const priorityLabel: Record<TicketPriorityEnum, string> = {
  [TicketPriorityEnum.LOW]: "Low",
  [TicketPriorityEnum.MEDIUM]: "Medium",
  [TicketPriorityEnum.HIGH]: "High",
  [TicketPriorityEnum.CRITICAL]: "Critical",
}

/* -------------------------------------------------------------------------- */
/*                                   Props                                    */
/* -------------------------------------------------------------------------- */

type Props = {
  categories: Category[]
  onEdit: (category: Category) => void

  // Opcional: permite ao parent remover da lista sem refetch
  onDeleted?: (removedIds: number[], root: Category) => void
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

function getDescendantIds(
  rootId: number,
  childrenByParent: Map<number, number[]>,
): number[] {
  const result: number[] = []
  const stack: number[] = [rootId]

  while (stack.length > 0) {
    const current = stack.pop()!
    const children = childrenByParent.get(current) ?? []
    for (const childId of children) {
      result.push(childId)
      stack.push(childId)
    }
  }

  return result
}

/* -------------------------------------------------------------------------- */
/*                                  Component                                 */
/* -------------------------------------------------------------------------- */

export function TableCategoryManagement({
  categories,
  onEdit,
  onDeleted,
}: Props) {
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteRoot, setDeleteRoot] = useState<Category | null>(null)
  const [deleteIds, setDeleteIds] = useState<number[]>([])
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim()
    return categories.filter(
      (c) =>
        !term ||
        c.name.toLowerCase().includes(term) ||
        c.description?.toLowerCase().includes(term),
    )
  }, [categories, search])

  useEffect(() => {
    setPage(1)
  }, [search, pageSize])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const start = (page - 1) * pageSize
  const end = start + pageSize
  const pageItems = filtered.slice(start, end)

  const childrenByParent = useMemo(() => {
    const m = new Map<number, number[]>()
    for (const c of categories) {
      if (c.parentID == null) continue
      const list = m.get(c.parentID) ?? []
      list.push(c.id)
      m.set(c.parentID, list)
    }
    return m
  }, [categories])

  function isLeaf(category: Category) {
    return !childrenByParent.has(category.id)
  }

  function askDelete(category: Category) {
    setDeleteError(null)

    const descendants = getDescendantIds(category.id, childrenByParent)
    const idsToDelete = [category.id, ...descendants]

    setDeleteRoot(category)
    setDeleteIds(idsToDelete)
    setDeleteOpen(true)
  }

  async function confirmDelete() {
    if (!deleteRoot) return

    try {
      setDeleting(true)
      setDeleteError(null)

      // Backend já faz cascade, então só precisas do ID raiz:
      await delete_category(deleteRoot.id)

      // Opcional: diz ao parent para remover localmente (raiz + descendentes)
      onDeleted?.(deleteIds.length ? deleteIds : [deleteRoot.id], deleteRoot)

      setDeleteOpen(false)
      setDeleteRoot(null)
      setDeleteIds([])
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete category")
    } finally {
      setDeleting(false)
    }
  }

  const childrenCount = Math.max(0, deleteIds.length - 1)

  return (
    <>
    <Card className="rounded-xl border border-gray-200 bg-white shadow-sm p-6 w-full h-full">
      <CardHeader className="border-b">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CardTitle className="flex items-center gap-3 text-lg font-semibold">
            <div className="rounded-lg bg-indigo-500 p-2">
              <Wrench className="h-5 w-5 text-white" />
            </div>
            Organization Categories
            <Badge className="ml-2 bg-indigo-200 text-indigo-800">
              {filtered.length}
            </Badge>
          </CardTitle>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                className="pl-10 md:w-[260px]"
                placeholder="Search categories..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {pageItems.length === 0 ? (
            <div className="py-16 text-center text-gray-500">
              No categories found
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Ticket priority</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {pageItems.map((category) => (
                    <TableRow key={category.id} className="hover:bg-orange-200  ">
                      <TableCell className="font-bold text-sm">
                        {category.name}
                      </TableCell>
                      <TableCell className="max-w-[320px] truncate">
                        {category.description}
                      </TableCell>
                      <TableCell>
                        {isLeaf(category) ? (
                          (() => {
                            const priority = category.defaultTicketPriority ?? TicketPriorityEnum.LOW
                            const priorityConfig = getPriorityConfig(priority)
                            const Icon = priorityConfig.icon

                            return (
                              <span
                                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                                style={{
                                  color: priorityConfig.color,
                                  backgroundColor: priorityConfig.bgColor,
                                  border: `1px solid ${priorityConfig.color}40`,
                                }}
                              >
                                {typeof Icon === "string" ? (
                                  <span>{Icon}</span>
                                ) : (
                                  <Icon className="h-3 w-3" />
                                )}
                                {priorityLabel[priority]}
                              </span>
                            )
                          })()
                        ) : (
                          <span className="text-xs font-medium text-gray-500">
                            Only leaf categories
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onEdit(category)}
                            className="cursor-pointer"
                          >
                            Edit
                          </Button>

                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => askDelete(category)}
                            title="Delete category (and all children)"
                            className="cursor-pointer"

                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

         
            </>
          )}
        </CardContent>
        <CardFooter className="flex items-center justify-between border-t px-6 mt-auto">
                <span className="text-sm text-gray-600">
                  Page {page} / {totalPages}
                </span>

                <div className="flex items-center gap-2">
                  <Select
                    value={String(pageSize)}
                    onValueChange={(v) => setPageSize(Number(v))}
                  >
                    <SelectTrigger className="w-[110px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 / page</SelectItem>
                      <SelectItem value="10">10 / page</SelectItem>
                      <SelectItem value="20">20 / page</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </CardFooter>
      </Card>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteOpen(false)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete category?</DialogTitle>
            <DialogDescription>
              {deleteRoot ? (
                <>
                  You are deleting <b>{deleteRoot.name}</b>
                  {childrenCount > 0 ? (
                    <> and <b>{childrenCount}</b> child category(ies).</>
                  ) : (
                    <>.</>
                  )}
                  <br />
                  This action cannot be undone.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {deleteError ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {deleteError}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleting || !deleteRoot}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
