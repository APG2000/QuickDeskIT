import type { fieldResponse } from '@/types/fieldTypes'
import { typeColors } from '@/types/fieldTypes'
import { GripVertical } from 'lucide-react'

interface DragOverlayCardProps {
  field: fieldResponse
}

export function DragOverlayCard({ field }: DragOverlayCardProps) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 bg-white rounded-xl border-2
        border-blue-400 shadow-2xl w-72 rotate-1 cursor-grabbing"
    >
      <GripVertical className="w-4 h-4 text-gray-400 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded text-white ${typeColors[field.type]}`}
          >
            {field.type}
          </span>
          {field.required && (
            <span className="text-xs text-red-500 font-bold">*required</span>
          )}
        </div>
        <p className="text-sm font-semibold text-gray-800 truncate">{field.label}</p>
        {field.description && (
          <p className="text-xs text-gray-500 truncate">{field.description}</p>
        )}
      </div>
    </div>
  )
}
