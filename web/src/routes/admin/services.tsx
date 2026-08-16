import { createFileRoute } from "@tanstack/react-router"
import {  useEffect, useState } from "react"
import type React from "react"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import {
  TableServicesManagement,
  type Service,
} from "@/components/admin/Tables/ServicesManagement"


import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { ServicesCatalog, updateService, createService, deleteService } from "@/Services/ServicesCatalog"
import {type UpdateServiceProps , type CreateServiceProps} from "@/Services/ServicesCatalog"
import { toast } from "sonner"


export const Route = createFileRoute("/admin/services")({
  component: ServiceManagementPage,
})

/* -------------------------------------------------------------------------- */
/*                                 Component                                  */
/* -------------------------------------------------------------------------- */

export default function ServiceManagementPage() {


  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [newService, setNewService] = useState<CreateServiceProps>({
    name: "",
    description: "",
  })
  const [serviceList, setServiceList] = useState<Service[]>([])
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [editService, setEditService] = useState<Service | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [deleteServiceItem, setDeleteServiceItem] = useState<Service | null>(null)

 //querie client 
  const queryClient = useQueryClient();

  //queries 
  const servicesQuery = useQuery({queryKey:["organizationServices"],queryFn:ServicesCatalog});

  //mutations 
  const updateServiceMutation=useMutation({
    mutationFn:(payload: UpdateServiceProps)=> updateService(payload),
    onSuccess:()=>{
      queryClient.invalidateQueries({queryKey:["organizationServices"]});
      setIsEditOpen(false);
      toast.success('Service updated successfully!',{
            style:{
              backgroundColor:"green",
              color:"white",
              fontSize:"16px",
            },
      });
    },
    onError:(error)=>{
       toast.error('Error updating service. Please try again.',{
            style:{
              backgroundColor:"red",
              color:"white",
              fontSize:"16px",
            },
          })
      console.error("Error updating service:",error);

    }
  })
  const createServiceMutation=useMutation({
    mutationFn:(payload: CreateServiceProps)=> createService(payload),
    onSuccess:()=>{
      queryClient.invalidateQueries({queryKey:["organizationServices"]});
      setIsCreateOpen(false);
      toast.success('Service created successfully!',{
            style:{
              backgroundColor:"green",
              color:"white",
              fontSize:"16px",
            },
      });
    },
    onError:(error)=>{
       toast.error('Error creating service. Please try again.',{
            style:{
              backgroundColor:"red",
              color:"white",
              fontSize:"16px",
            },
          })
      console.error("Error creating service:",error);

    }
  })  

  const deleteServiceMutation = useMutation({
    mutationFn: (serviceId: number) => deleteService(serviceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizationServices"] });
      setIsDeleteOpen(false)
      setDeleteServiceItem(null)
      toast.success("Service deleted successfully!", {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })
    },
    onError: (error) => {
      toast.error("Error deleting service. Please try again.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
      console.error("Error deleting service:", error)
    },
  })
  
  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editService) return

    const payload: UpdateServiceProps = {
      id: editService.id,
      name: editService.name,
      description: editService.description ?? undefined,
    };

    await updateServiceMutation.mutateAsync(payload);
    
  }
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newService.name.trim() === "" || newService.description.trim() === "") {
      toast.error("Please fill in all fields.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      });
      return;
    }
    if (newService.name.length < 3) {
      toast.error("Service name must be at least 3 characters long.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      });
      return;
    }
    if (newService.description.length < 10) {
      toast.error("Service description must be at least 10 characters long.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      });
      return;
    } 
    

    const payload: CreateServiceProps = {
      organizationID: 1, // depois no segundo semenestre ver como vamos fazer isso
      name: newService.name,
      description: newService.description,
    };

    await createServiceMutation.mutateAsync(payload);
    
  }

   useEffect(() => {
    setServiceList(servicesQuery.data || [])
  }, [servicesQuery.data])

  return (

    
    <div className="flex flex-col gap-6 p-6  w-full h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Service Management</h1>
          <p className="text-sm text-muted-foreground">
            Manage the services offered by your organization.
          </p>
        </div>

        <Button onClick={() => setIsCreateOpen(true)} className="flex gap-2">
          <Plus className="h-4 w-4" />
          Add Service
        </Button>
      </div>

      {/* Table */}
      
      <TableServicesManagement
          services={serviceList}
          onEdit={(service) => {
            setEditService(service)
            setIsEditOpen(true)
          }}
          onDelete={(service) => {
            setDeleteServiceItem(service)
            setIsDeleteOpen(true)
          }}
        />
      


      {/* Create modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create service</DialogTitle>
          </DialogHeader>

          <form className="space-y-4" onSubmit={
            (e) => {
              e.preventDefault();
              
              handleSubmit(e);
            }
          }>
            <Input
              
              placeholder="Name"
              value={newService.name}
              onChange={(e) =>
                setNewService((p) => ({ ...p, name: e.target.value }))
              }

            />
            <Textarea
              placeholder="Description"
              value={newService.description}
              onChange={(e) =>
                setNewService((p) => ({ ...p, description: e.target.value }))
              }
            />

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
            <DialogTitle>Edit service</DialogTitle>
          </DialogHeader>

          {editService && (
            <form className="space-y-4" onSubmit={handleEdit}>
              <Input
                value={editService.name}
                onChange={(e) =>
                  setEditService((p) =>
                    p ? { ...p, name: e.target.value } : p,
                  )
                }
              />
              <Textarea
                value={editService.description ?? ""}
                onChange={(e) =>
                  setEditService((p) =>
                    p ? { ...p, description: e.target.value } : p,
                  )
                }
              />

              <DialogFooter>
                <Button type="submit">Save</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete modal */}
      <Dialog
        open={isDeleteOpen}
        onOpenChange={(open) => {
          setIsDeleteOpen(open)
          if (!open) setDeleteServiceItem(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete service</DialogTitle>
            <DialogDescription>
              {deleteServiceItem
                ? `Are you sure you want to delete "${deleteServiceItem.name}"? This action cannot be undone.`
                : "Are you sure you want to delete this service? This action cannot be undone."}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsDeleteOpen(false)
                setDeleteServiceItem(null)
              }}
              disabled={deleteServiceMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!deleteServiceItem) return
                deleteServiceMutation.mutate(deleteServiceItem.id)
              }}
              disabled={deleteServiceMutation.isPending || !deleteServiceItem}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
