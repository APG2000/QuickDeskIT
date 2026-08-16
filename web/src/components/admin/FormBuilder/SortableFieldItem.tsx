/**
 * SortableFieldItem  (v4)
 * No framer-motion, no CSS transitions that run during drag.
 * opacity:0 on the source element while dragging (DragOverlay shows the ghost).
 */
import { memo } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, X, Copy } from 'lucide-react'
import type { fieldResponse } from '@/types/fieldTypes'
import { FieldPreviewRenderer } from './FieldPreviewRenderer'

interface Props {
  field: fieldResponse
  index: number
  onRemove: (id: string) => void
  onDuplicate: (field: fieldResponse) => void
}

export const SortableFieldItem = memo(function SortableFieldItem({ field, onRemove, onDuplicate }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: field._id,
    data: { source: 'preview', field },
  })

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0 : 1,
      }}
      className="p-4 bg-gray-50 rounded-lg border border-gray-200 relative group hover:border-blue-200"
    >
      <button
        {...attributes}
        {...listeners}
        className="absolute top-3 left-3 p-1 text-gray-300 hover:text-gray-500 cursor-grab active:cursor-grabbing touch-none"
        tabIndex={-1}
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100">
        <button onClick={() => onDuplicate(field)}
          className="p-1.5 bg-blue-500 text-white rounded-full hover:bg-blue-600">
          <Copy className="w-3 h-3" />
        </button>
        <button onClick={() => onRemove(field._id)}
          className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600">
          <X className="w-3 h-3" />
        </button>
      </div>

      <div className="pl-6">
        <FieldPreviewRenderer field={field} />
      </div>
    </div>
  )
})
