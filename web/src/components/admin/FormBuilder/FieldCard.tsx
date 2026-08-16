/**
 * FieldCard — lightweight field card for the Form Builder
 * -------------------------------------------------------
 * This is a stripped-down version of FieldView specifically for
 * the Available Fields panel inside the builder.
 *
 * WHY NOT USE FieldView:
 *   FieldView mounts an <EditFieldModal> (a full Radix Dialog) inside
 *   every card. With 20 fields, that means 20 Dialogs mounting at
 *   once when the Edit Form modal opens → causes the 2s delay + opacity
 *   glitch (all those portals painting simultaneously).
 *
 * This component:
 *   • Has NO Dialog inside — the edit modal is hoisted to the panel level
 *   • Is wrapped in React.memo — only re-renders when its own props change
 *   • Has NO CSS transition classes that run during drag
 */

import { memo } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { typeColors } from '@/types/fieldTypes'
import type { fieldResponse } from '@/types/fieldTypes'

interface FieldCardProps {
  field: fieldResponse
  isSelected: boolean
  onAdd: () => void
  onEdit: () => void
}

export const FieldCard = memo(function FieldCard({
  field,
  isSelected,
  onAdd,
  onEdit,
}: FieldCardProps) {
  return (
    <div
      className={`flex flex-col p-4 rounded-xl bg-white border cursor-default select-none
        ${isSelected ? 'border-green-400 ring-2 ring-green-200' : 'border-gray-200'}`}
    >
      {/* Header row */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`${typeColors[field.type]} text-white text-xs font-semibold px-2 py-0.5 rounded`}>
            {field.type}
          </span>
          {field.required && <span className="text-red-500 font-bold">*</span>}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); onAdd() }}
            title="Add to form"
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-green-600"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onEdit() }}
            title="Edit field"
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-blue-600"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Label + name */}
      <p className="text-sm font-semibold text-gray-900 leading-tight">{field.label}</p>
      <p className="text-xs font-mono text-gray-400 mt-0.5">{field.name}</p>

      {/* Description */}
      {field.description && (
        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{field.description}</p>
      )}

      {/* Options preview */}
      {field.options && field.options.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {field.options.slice(0, 3).map((opt) => (
            <span key={opt} className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">
              {opt}
            </span>
          ))}
          {field.options.length > 3 && (
            <span className="text-xs text-gray-400">+{field.options.length - 3}</span>
          )}
        </div>
      )}
    </div>
  )
})
