/**
 * AvailableFieldsPanel  (v4)
 * --------------------------
 * - Uses DraggableAvailableField with lightweight FieldCard (no Dialog per card)
 * - EditFieldModal hoisted here — ONE instance total, opened on demand
 * - useFieldMutations called ONCE here
 * - No SortableContext, no AnimatePresence
 * - memo on each card prevents re-renders during drag
 */

import { useMemo, useCallback, useState } from 'react'
import { Search, Filter, GripVertical, Plus } from 'lucide-react'
import type { fieldResponse, FieldType } from '@/types/fieldTypes'
import { DraggableAvailableField } from './DraggableAvailableField'
import { useFieldMutations } from '../Fields/useFieldMutations'
import { EditFieldModal } from '../Fields/EditFieldModal'

interface AvailableFieldsPanelProps {
  fieldData: fieldResponse[]
  selectedFieldIdSet: Set<string>
  searchTerm: string
  activeFilter: string
  onSearchChange: (term: string) => void
  onFilterChange: (filter: string) => void
  onAddField: (field: fieldResponse) => void
}

const FIELD_TYPES: FieldType[] = [
  'text', 'number', 'email', 'checkbox', 'radio',
  'select', 'textarea', 'date', 'file', 'phone',
]
const STATUSES = ['all', ...FIELD_TYPES]

export function AvailableFieldsPanel({
  fieldData,
  selectedFieldIdSet,
  searchTerm,
  activeFilter,
  onSearchChange,
  onFilterChange,
  onAddField,
}: AvailableFieldsPanelProps) {
  const { editFieldMutation } = useFieldMutations()

  // Single EditFieldModal instance hoisted here — NOT inside each card
  const [editingField, setEditingField] = useState<fieldResponse | null>(null)

  const handleSaveEdit = useCallback((editedField: any) => {
    if (editedField?._id) {
      const { _id, ...data } = editedField
      editFieldMutation.mutate({ id: _id, data })
    }
    setEditingField(null)
  }, [editFieldMutation])

  const filteredFields = useMemo(() => {
    let result = fieldData
    if (activeFilter !== 'all') {
      result = result.filter((f) => f.type === activeFilter)
    }
    const q = searchTerm.trim().toLowerCase()
    if (q) {
      result = result.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.label.toLowerCase().includes(q) ||
          (f.description && f.description.toLowerCase().includes(q)),
      )
    }
    return result
  }, [fieldData, searchTerm, activeFilter])

  return (
    <div className="flex-1 flex flex-col gap-4">
      {/* Header */}
      <div className="bg-white rounded-xl p-5 shadow-sm border border-blue-100">
        <h3 className="text-xl font-bold text-gray-900 mb-1">Available Fields</h3>
        <p className="text-xs text-gray-400 mb-4 flex items-center gap-1">
          <GripVertical className="w-3 h-3 inline" />
          Drag into preview, or click <Plus className="w-3 h-3 inline mx-0.5" /> to add
        </p>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search fields..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Filter className="h-4 w-4 text-gray-400 flex-shrink-0" />
          {STATUSES.map((status) => (
            <button
              key={status}
              onClick={() => onFilterChange(status)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                activeFilter === status
                  ? status === 'all' ? 'bg-gray-900 text-white' : 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {status === 'all' ? 'All' : status}
            </button>
          ))}
        </div>
      </div>

      {/* Field grid */}
      <div className="rounded-xl p-3 shadow-sm border border-blue-100 max-h-[580px] overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {filteredFields.length > 0 ? (
            filteredFields.map((field) => (
              <DraggableAvailableField
                key={field._id}
                field={field}
                isSelected={selectedFieldIdSet.has(field._id)}
                onAdd={onAddField}
                onEdit={setEditingField}
              />
            ))
          ) : (
            <p className="text-gray-400 text-sm text-center py-8 col-span-2">No fields found</p>
          )}
        </div>
      </div>

      {/* Single EditFieldModal for the whole panel */}
      {editingField && (
        <EditFieldModal
          open={!!editingField}
          onOpenChange={(open) => { if (!open) setEditingField(null) }}
          editingField={editingField}
          onSave={handleSaveEdit}
          onCancel={() => setEditingField(null)}
        />
      )}
    </div>
  )
}
