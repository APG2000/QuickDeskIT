import { createFileRoute } from "@tanstack/react-router"
import { useMemo, useState } from "react"
import type React from "react"
import { Plus } from "lucide-react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { get_categories, create_category, update_category } from "@/Services/CategoryService"
import { ServicesCatalog } from "@/Services/ServicesCatalog"
import { TableCategoryManagement, type Category } from "@/components/admin/Tables/CategoryManagement"
import { TicketPriorityEnum } from "@/enum/ticketPriorityEnum"

/* -------------------------------------------------------------------------- */
/*                                   Route                                    */
/* -------------------------------------------------------------------------- */

export const Route = createFileRoute("/admin/categories")({
  component: CategoryManagementPage,
})

/* -------------------------------------------------------------------------- */
/*                                 Component                                  */
/* -------------------------------------------------------------------------- */

export default function CategoryManagementPage() {
  const queryClient = useQueryClient()

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: get_categories,
  })

  const { data: services = [], isLoading: servicesLoading } = useQuery({
    queryKey: ["services"],
    queryFn: ServicesCatalog,
  })

  const isLoading = categoriesLoading || servicesLoading

  const categoriesList = categories as Category[]
  const servicesList = services as Array<{ id: number; name: string }>

  /* ----------------------------- Create modal ------------------------------ */

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const [newCategory, setNewCategory] = useState<{
    serviceID: number | null
    parentID: number | null
    name: string
    description: string
    defaultTicketPriority: TicketPriorityEnum
  }>({
    serviceID: null,
    parentID: null,
    name: "",
    description: "",
    defaultTicketPriority: TicketPriorityEnum.LOW,
  })

  // categorias possíveis para parent: só depois do service escolhido
  const availableParentsForCreate = useMemo(() => {
    if (!newCategory.serviceID) return []
    return categoriesList.filter((c) => c.serviceID === newCategory.serviceID)
  }, [categoriesList, newCategory.serviceID])

  const createMutation = useMutation({
    mutationFn: create_category,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] })
      setIsCreateOpen(false)
      setNewCategory({
        serviceID: null,
        parentID: null,
        name: "",
        description: "",
        defaultTicketPriority: TicketPriorityEnum.LOW,
      })
      toast.success("Category created successfully!", {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })
    },
    onError: (error) => {
      toast.error("Error creating category. Please try again.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
      console.error("Error creating category:", error)
    },
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)

    if (!newCategory.serviceID) {
      setCreateError("Please select a service.")
      return
    }
    if (!newCategory.name.trim() || !newCategory.description.trim()) {
      setCreateError("Name and description are required.")
      return
    }

    createMutation.mutate({
      serviceID: newCategory.serviceID,
      parentID: newCategory.parentID ?? undefined,
      name: newCategory.name.trim(),
      description: newCategory.description.trim(),
      defaultTicketPriority: newCategory.defaultTicketPriority,
    })
  }

  /* ------------------------------ Edit modal ------------------------------- */

  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // guardo parentID como null para "root"
  const [editCategory, setEditCategory] = useState<{
    id: number
    serviceID: number
    parentID: number | null
    name: string
    description?: string | null
    defaultTicketPriority: TicketPriorityEnum
  } | null>(null)

  const availableParentsForEdit = useMemo(() => {
    if (!editCategory) return []
    // mesmo service e não pode escolher a si próprio como parent
    return categoriesList.filter(
      (c) => c.serviceID === editCategory.serviceID && c.id !== editCategory.id,
    )
  }, [categoriesList, editCategory])

  const editCategoryIsLeaf = useMemo(() => {
    if (!editCategory) return false
    return !categoriesList.some((c) => c.parentID === editCategory.id)
  }, [categoriesList, editCategory])

  const updateMutation = useMutation({
    mutationFn: update_category,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] })
      setIsEditOpen(false)
      setEditCategory(null)
      toast.success("Category updated successfully!", {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })
    },
    onError: (error) => {
      toast.error("Error updating category. Please try again.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
      console.error("Error updating category:", error)
    },
  })

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editCategory) return

    setEditError(null)

    if (!editCategory.name.trim() || !editCategory.description?.trim()) {
      setEditError("Name and description are required.")
      return
    }

    updateMutation.mutate({
      id: editCategory.id,
      parentID: editCategory.parentID ?? undefined,
      name: editCategory.name.trim(),
      description: editCategory.description.trim(),
      defaultTicketPriority: editCategoryIsLeaf
        ? editCategory.defaultTicketPriority
        : undefined,
    })
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-orange-500 border-r-transparent"></div>
          <p className="mt-4 text-lg font-semibold text-gray-700">Loading categories...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-6 w-full h-full ">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Category Management</h1>
          <p className="text-sm text-muted-foreground">
            Manage the categories offered by your organization.
          </p>
        </div>

        <Button
          onClick={() => {
            setCreateError(null)
            setNewCategory({
              serviceID: null,
              parentID: null,
              name: "",
              description: "",
              defaultTicketPriority: TicketPriorityEnum.LOW,
            })
            setIsCreateOpen(true)
          }}
          className="flex gap-2"
        >
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      {/* Table */}
      <TableCategoryManagement
        categories={categoriesList}
        onEdit={(c) => {
          setEditError(null)
          setEditCategory({
            id: c.id,
            serviceID: c.serviceID,
            name: c.name,
            description: c.description,
            parentID: c.parentID ?? null,
            defaultTicketPriority: c.defaultTicketPriority ?? TicketPriorityEnum.LOW,
          })
          setIsEditOpen(true)
        }}
        onDeleted={() => {
          queryClient.invalidateQueries({ queryKey: ["categories"] })
        }}
      />

      {/* Create modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create category</DialogTitle>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleCreate}>
            {/* Service */}
            <div className="space-y-1">
              <label className="text-sm font-medium">Service</label>
              <Select
                value={newCategory.serviceID ? String(newCategory.serviceID) : ""}
                onValueChange={(value) => {
                  const serviceID = Number(value)
                  // ao mudar service, limpamos parent para evitar parent inválido
                  setNewCategory((p) => ({ ...p, serviceID, parentID: null }))
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a service" />
                </SelectTrigger>
                <SelectContent>
                  {servicesList.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Parent (opcional) */}
            <div className="space-y-1">
              <label className="text-sm font-medium">Parent category (optional)</label>
              <Select
                value={newCategory.parentID ? String(newCategory.parentID) : "__root__"}
                onValueChange={(value) => {
                  setNewCategory((p) => ({
                    ...p,
                    parentID: value === "__root__" ? null : Number(value),
                  }))
                }}
                disabled={!newCategory.serviceID}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No parent (root)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__root__">No parent (root)</SelectItem>
                  {availableParentsForCreate.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Input
              placeholder="Name"
              value={newCategory.name}
              onChange={(e) =>
                setNewCategory((p) => ({ ...p, name: e.target.value }))
              }
            />

            <Textarea
              placeholder="Description"
              value={newCategory.description}
              onChange={(e) =>
                setNewCategory((p) => ({ ...p, description: e.target.value }))
              }
            />

            <div className="space-y-1">
              <label className="text-sm font-medium">Default ticket priority</label>
              <Select
                value={newCategory.defaultTicketPriority}
                onValueChange={(value) =>
                  setNewCategory((p) => ({
                    ...p,
                    defaultTicketPriority: value as TicketPriorityEnum,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TicketPriorityEnum.LOW}>Low</SelectItem>
                  <SelectItem value={TicketPriorityEnum.MEDIUM}>Medium</SelectItem>
                  <SelectItem value={TicketPriorityEnum.HIGH}>High</SelectItem>
                  <SelectItem value={TicketPriorityEnum.CRITICAL}>Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {createError && <p className="text-sm text-red-500">{createError}</p>}

            <DialogFooter>
              <Button type="submit">Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit modal */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit category</DialogTitle>
          </DialogHeader>

          {editCategory && (
            <form className="space-y-4" onSubmit={handleEdit}>
              {/* Parent (opcional) */}
              <div className="space-y-1">
                <label className="text-sm font-medium">Parent category (optional)</label>
                <Select
                  value={editCategory.parentID ? String(editCategory.parentID) : "__root__"}
                  onValueChange={(value) => {
                    setEditCategory((p) =>
                      p
                        ? { ...p, parentID: value === "__root__" ? null : Number(value) }
                        : p,
                    )
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No parent (root)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__root__">No parent (root)</SelectItem>
                    {availableParentsForEdit.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Input
                value={editCategory.name}
                onChange={(e) =>
                  setEditCategory((p) => (p ? { ...p, name: e.target.value } : p))
                }
              />

              <Textarea
                value={editCategory.description ?? ""}
                onChange={(e) =>
                  setEditCategory((p) =>
                    p ? { ...p, description: e.target.value } : p,
                  )
                }
              />

              {editCategoryIsLeaf ? (
                <div className="space-y-1">
                  <label className="text-sm font-medium">Default ticket priority</label>
                  <Select
                    value={editCategory.defaultTicketPriority}
                    onValueChange={(value) =>
                      setEditCategory((p) =>
                        p
                          ? { ...p, defaultTicketPriority: value as TicketPriorityEnum }
                          : p,
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={TicketPriorityEnum.LOW}>Low</SelectItem>
                      <SelectItem value={TicketPriorityEnum.MEDIUM}>Medium</SelectItem>
                      <SelectItem value={TicketPriorityEnum.HIGH}>High</SelectItem>
                      <SelectItem value={TicketPriorityEnum.CRITICAL}>Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              {editError && <p className="text-sm text-red-500">{editError}</p>}

              <DialogFooter>
                <Button type="submit">Save</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
