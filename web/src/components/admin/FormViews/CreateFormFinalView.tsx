/**
 * CreateFormFinalView  (v4)
 * No framer-motion, single sensor, pointerWithin, dropAnimation null.
 */
import { useState } from 'react'
import { FileText } from 'lucide-react'
import {
  DndContext, DragOverlay, PointerSensor,
  useSensor, useSensors, pointerWithin,
} from '@dnd-kit/core'
import { snapCenterToCursor } from '@dnd-kit/modifiers'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import type { Service, Category, FormularioCreactionProps } from '@/types/types'
import type { fieldResponse } from '@/types/fieldTypes'
import { get_all_fields } from '@/Services/FieldServices'
import { create_new_form } from '@/Services/FormServices'
import { useFormBuilderDnd } from '@/hooks/useFormBuilderDnd'
import { AvailableFieldsPanel } from '@/components/admin/FormBuilder/AvailableFieldsPanel'
import { FormPreviewPanel } from '@/components/admin/FormBuilder/FormPreviewPanel'
import { DragOverlayCard } from '@/components/admin/FormBuilder/DragOverlayCard'

interface Props {
  selectedService: Service | null
  selectedCategory: Category | null
  closeCreateFormModal?: () => void
}

export default function CreateFormFinalView({ selectedService, selectedCategory, closeCreateFormModal }: Props) {
  const queryClient = useQueryClient()
  const { data: fieldData = [] } = useQuery<fieldResponse[]>({
    queryKey: ['fields'],
    queryFn: get_all_fields,
    staleTime: 1000 * 60 * 5,
  })
  const [formName, setFormName] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [activeFilter, setActiveFilter] = useState('all')

  const { selectedFields, selectedFieldIds, selectedFieldIdSet, activeDragField,
    addField, removeField, duplicateField, handleDragStart, handleDragOver, handleDragEnd
  } = useFormBuilderDnd()

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 3 } }))

  const createFormMutation = useMutation({
    mutationFn: create_new_form,
    onSuccess: () => {
      toast.success('Form created successfully!', { style: { backgroundColor: 'green', color: 'white', fontSize: '16px' } })
      queryClient.invalidateQueries({ queryKey: ['forms'] })
      closeCreateFormModal?.()
    },
    onError: () => toast.error('Failed to create form.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } }),
  })

  const handleCreateForm = () => {
    if (formName.length < 5) return toast.error('Form name must be at least 5 characters.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    if (formName.length > 50) return toast.error('Form name too long.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    if (formDescription.length < 5) return toast.error('Description must be at least 5 characters.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    if (formDescription.length > 100) return toast.error('Description too long.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    if (selectedFields.length === 0) return toast.error('Add at least one field.', { style: { backgroundColor: 'red', color: 'white', fontSize: '16px' } })
    createFormMutation.mutate({
      organizationID: 1,
      serviceID: selectedService!.id,
      categoryID: selectedCategory!.id,
      name: formName,
      description: formDescription,
      fieldIDs: selectedFields.map((f) => f._id.startsWith('dup_') ? f._id.split('_')[1] : f._id),
    })
  }

  return (
    <div className="flex flex-col p-6">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <FileText className="w-8 h-8 text-orange-600" /> Form Builder
        </h2>
        <p className="text-gray-500 text-sm mt-1">Drag fields into the preview, then reorder as needed</p>
      </div>

      <div className="bg-white rounded-xl p-4 shadow-sm border border-orange-100 mb-5">
        <div className="flex items-center gap-5 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Service:</span>
            <span className="font-semibold text-sm text-gray-900 px-3 py-1 bg-orange-50 rounded-lg">{selectedService?.name}</span>
          </div>
          <div className="h-4 w-px bg-gray-300" />
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Category:</span>
            <span className="font-semibold text-sm text-gray-900 px-3 py-1 bg-orange-50 rounded-lg">{selectedCategory?.name}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 shadow-sm border border-orange-100 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-gray-700">Form Name *</label>
            <Input placeholder="e.g., IT Support Request" value={formName} onChange={(e) => setFormName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-gray-700">Form Description *</label>
            <Input placeholder="e.g., Submit your IT support requests" value={formDescription} onChange={(e) => setFormDescription(e.target.value)} />
          </div>
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={pointerWithin}
        onDragStart={handleDragStart} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
        <div className="flex flex-row w-full gap-5">
          <AvailableFieldsPanel fieldData={fieldData} selectedFieldIdSet={selectedFieldIdSet}
            searchTerm={searchTerm} activeFilter={activeFilter}
            onSearchChange={setSearchTerm} onFilterChange={setActiveFilter} onAddField={addField} />
          <FormPreviewPanel formName={formName} formDescription={formDescription}
            selectedFields={selectedFields} selectedFieldIds={selectedFieldIds}
            onRemove={removeField} onDuplicate={duplicateField}
            onSubmit={handleCreateForm} submitLabel="Create Form"
            isPending={createFormMutation.isPending} accentColor="orange" />
        </div>
        <DragOverlay modifiers={[snapCenterToCursor]} dropAnimation={null}>
          {activeDragField ? <DragOverlayCard field={activeDragField} /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
