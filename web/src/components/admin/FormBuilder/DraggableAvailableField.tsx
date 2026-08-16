/**
 * DraggableAvailableField  (v4)
 * Uses the lightweight FieldCard instead of FieldView.
 * No Dialog, no hooks beyond useDraggable, wrapped in memo.
 */

import { memo } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { GripVertical } from 'lucide-react'
import type { fieldResponse } from '@/types/fieldTypes'
import { FieldCard } from './FieldCard'

interface DraggableAvailableFieldProps {
  field: fieldResponse
  isSelected: boolean
  onAdd: (field: fieldResponse) => void
  onEdit: (field: fieldResponse) => void
}

export const DraggableAvailableField = memo(function DraggableAvailableField({
  field,
  isSelected,
  onAdd,
  onEdit,
}: DraggableAvailableFieldProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `available::${field._id}`,
    data: { source: 'available', field },
  })

  return (
    <div
      ref={setNodeRef}
      className={isDragging ? 'opacity-30' : ''}
    >
      {/* Grip handle only — does not intercept card clicks */}
      <div className="relative">
        <button
          {...attributes}
          {...listeners}
          className="absolute top-2 left-2 z-10 p-1 rounded bg-white border border-gray-100
            shadow-sm text-gray-300 hover:text-blue-400 cursor-grab active:cursor-grabbing"
          tabIndex={-1}
          aria-label="Drag to form"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>

        <FieldCard
          field={field}
          isSelected={isSelected}
          onAdd={() => onAdd(field)}
          onEdit={() => onEdit(field)}
        />
      </div>
    </div>
  )
})
