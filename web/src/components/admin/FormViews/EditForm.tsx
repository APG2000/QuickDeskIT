import type { Formulario } from '@/types/types'
import { useState, useEffect } from 'react'
import { FileText } from 'lucide-react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
} from '@dnd-kit/core'
import { snapCenterToCursor } from '@dnd-kit/modifiers'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { fieldResponse } from '@/types/fieldTypes'
import { get_all_fields } from '@/Services/FieldServices'
import { update_form } from '@/Services/FormServices'
import { useFormBuilderDnd } from '@/hooks/useFormBuilderDnd'
import { AvailableFieldsPanel } from '@/components/admin/FormBuilder/AvailableFieldsPanel'
import { FormPreviewPanel } from '@/components/admin/FormBuilder/FormPreviewPanel'
import { DragOverlayCard } from '@/components/admin/FormBuilder/DragOverlayCard'
import { motion } from 'framer-motion'
import { Textarea } from '@/components/ui/textarea'
interface EditFormProps {
  formulario: Formulario
  closeModal?: () => void
  open?: boolean
}

function EditForm({ formulario, closeModal, open }: EditFormProps) {
  const queryClient = useQueryClient()

  const { data: fieldData = [] } = useQuery<fieldResponse[]>({
    queryKey: ['fields'],
    queryFn: get_all_fields,
    staleTime: 1000 * 60 * 5,
  })

  const [newFormName, setNewFormName] = useState(formulario.name)
  const [newFormDescription, setNewFormDescription] = useState(formulario.description)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeFilter, setActiveFilter] = useState('all')

  const {
    selectedFields,
    selectedFieldIds,
    selectedFieldIdSet,
    activeDragField,
    resetFields,
    addField,
    removeField,
    duplicateField,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
  } = useFormBuilderDnd()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 3 } }),
  )

  useEffect(() => {
    if (!open || fieldData.length === 0) return
    setNewFormName(formulario.name)
    setNewFormDescription(formulario.description)
    setSearchTerm('')
    setActiveFilter('all')
    const fieldIds: string[] = (formulario.fields ?? []).map((fId: any) =>
      typeof fId === 'object' && fId._id ? fId._id : String(fId),
    )
    resetFields(
      fieldIds
        .map((id) => fieldData.find((f: fieldResponse) => f._id === id))
        .filter((f): f is fieldResponse => f !== undefined),
    )
  }, [open, fieldData, formulario]) // eslint-disable-line react-hooks/exhaustive-deps

  const updateFormMutation = useMutation({
    mutationFn: (formData: any) => update_form(formData, String(formulario._id)),
    onSuccess: () => {
      toast.success('Form updated successfully!', {
        style: { backgroundColor: 'green', color: 'white', fontSize: '16px' },
      })
      queryClient.invalidateQueries({ queryKey: ['forms'] })
      closeModal?.()
    },
    onError: () => {
      toast.error('Error updating form', {
        style: { backgroundColor: 'red', color: 'white', fontSize: '16px' },
      })
    },
  })

  const handleUpdateForm = () => {
    if (newFormName.length < 5) {
      return toast.error('Form name must be at least 5 characters long.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    }
    if (newFormName.length > 100) {
      return toast.error('Form name must be less than 50 characters long.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    }
    if (newFormDescription.length < 5) {
      return toast.error('Form description must be at least 5 characters long.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    }
    if (newFormDescription.length > 2000) {
      return toast.error('Form description must be less than 100 characters long.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    }
    updateFormMutation.mutate({
      name: newFormName,
      description: newFormDescription,
      fieldIDs: selectedFields.map((f) =>
        f._id.startsWith('dup_') ? f._id.split('_')[1] : f._id,
      ),
    })
  }

    return (
        <Dialog open={open} onOpenChange={(isOpen: boolean) => !isOpen && closeModal && closeModal()}>
            <DialogContent className="min-h-[90vh] max-h-[90vh] min-w-[120vh] max-w-[100vh] overflow-hidden flex flex-col gap-0 p-0 bg-background">
                <DialogHeader className='px-6 pt-6'>
                    <DialogTitle className='text-2xl'>
                        <FileText className="w-10 h-10 text-blue-600" />
                        Edit Form
                    </DialogTitle>
                    <DialogDescription>
                        <p className="text-gray-600">Update form details and manage fields</p>
                    </DialogDescription>
                </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Service & Category */}
          <div className="bg-white rounded-xl p-5 shadow-sm border border-blue-100 mb-6">
            <div className="flex items-center gap-6 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">Service:</span>
                <span className="font-semibold text-gray-900 px-3 py-1.5 bg-blue-50 rounded-lg text-sm">
                  {formulario.serviceName}
                </span>
              </div>
              <div className="h-5 w-px bg-gray-300" />
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">Category:</span>
                <span className="font-semibold text-gray-900 px-3 py-1.5 bg-blue-50 rounded-lg text-sm">
                  {formulario.categoryName}
                </span>
              </div>
            </div>
          </div>

                    {/* Form Name and Description */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className='bg-white rounded-xl p-6 shadow-sm border border-blue-100 mb-8'
                    >
                        <h3 className='text-xl font-bold text-gray-900 mb-4'>Form Details</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className='flex flex-col gap-2'>
                                <label className='text-sm font-semibold text-gray-700'>Form Name *</label>
                                <Input
                                    type="text"
                                    placeholder="e.g., IT Support Request"
                                    value={newFormName}
                                    onChange={(e) => setNewFormName(e.target.value)}
                                    className='border-gray-300 focus:border-blue-500 focus:ring-blue-500'
                                />
                            </div>
                            <div className='flex flex-col gap-2'>
                                <label className='text-sm font-semibold text-gray-700'>Form Description</label>
                                <Textarea
                                    placeholder="e.g., Submit your IT support requests"
                                    value={newFormDescription}
                                    onChange={(e) => setNewFormDescription(e.target.value)}
                                    className='border-gray-300 focus:border-blue-500 focus:ring-blue-500'
                                />
                            </div>
                        </div>
                    </motion.div>

          {/* DnD builder */}
          <DndContext
            sensors={sensors}
            collisionDetection={pointerWithin}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            <div className="flex flex-row w-full gap-5">
              <AvailableFieldsPanel
                fieldData={fieldData}
                selectedFieldIdSet={selectedFieldIdSet}
                searchTerm={searchTerm}
                activeFilter={activeFilter}
                onSearchChange={setSearchTerm}
                onFilterChange={setActiveFilter}
                onAddField={addField}
              />
              <FormPreviewPanel
                formName={newFormName}
                formDescription={newFormDescription}
                selectedFields={selectedFields}
                selectedFieldIds={selectedFieldIds}
                onRemove={removeField}
                onDuplicate={duplicateField}
                onSubmit={handleUpdateForm}
                submitLabel="Update Form"
                isPending={updateFormMutation.isPending}
                accentColor="blue"
              />
            </div>

            <DragOverlay modifiers={[snapCenterToCursor]} dropAnimation={null}>
              {activeDragField ? <DragOverlayCard field={activeDragField} /> : null}
            </DragOverlay>
          </DndContext>
        </div>

        <DialogFooter className="px-6 py-4 border-t">
          <Button variant="secondary" onClick={closeModal}>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default EditForm
