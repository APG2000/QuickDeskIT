/**
 * FormPreviewPanel  (v3 — performance fix)
 * -------------------------------------------------------------------
 * FIXES:
 *  - AnimatePresence removed from the sortable list — was re-animating
 *    all items on every reorder during drag, causing visible stutter.
 *  - SortableFieldItem no longer uses framer-motion for the container.
 */

import { Eye } from 'lucide-react'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Button } from '@/components/ui/button'
import type { fieldResponse } from '@/types/fieldTypes'
import { SortableFieldItem } from './SortableFieldItem'
import { PreviewDropZone } from './PreviewDropZone'

interface FormPreviewPanelProps {
  formName: string
  formDescription: string
  selectedFields: fieldResponse[]
  selectedFieldIds: string[]
  onRemove: (id: string) => void
  onDuplicate: (field: fieldResponse) => void
  onSubmit: () => void
  submitLabel: string
  isPending: boolean
  accentColor?: 'blue' | 'orange'
}

export function FormPreviewPanel({
  formName,
  formDescription,
  selectedFields,
  selectedFieldIds,
  onRemove,
  onDuplicate,
  onSubmit,
  submitLabel,
  isPending,
  accentColor = 'blue',
}: FormPreviewPanelProps) {
  const gradientClass =
    accentColor === 'orange'
      ? 'from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700'
      : 'from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700'

  return (
    <div
      className="flex-1 bg-white rounded-xl shadow-sm border border-blue-100 p-6
        sticky top-6 self-start max-h-[calc(100vh-8rem)] overflow-y-auto"
    >
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Eye className={`w-6 h-6 text-${accentColor}-600`} />
          Form Preview
        </h3>
        <span className="text-sm text-gray-500">{selectedFields.length} fields</span>
      </div>
      <p className="text-xs text-gray-400 mb-4">
        Drag ⠿ to reorder · hover to remove or duplicate
      </p>

      <div className="px-2 pb-4">
        <h4 className="text-xl font-bold text-gray-900">
          {formName || <span className="text-gray-300 italic">Form Name</span>}
        </h4>
        {formDescription && (
          <p className="text-sm text-gray-600 mt-1">{formDescription}</p>
        )}
      </div>

      <SortableContext items={selectedFieldIds} strategy={verticalListSortingStrategy}>
        <PreviewDropZone isEmpty={selectedFields.length === 0}>
          {/* No AnimatePresence — plain div, no re-animation on reorder */}
          <div className="space-y-3">
            {selectedFields.map((field, index) => (
              <SortableFieldItem
                key={field._id}
                field={field}
                index={index}
                onRemove={onRemove}
                onDuplicate={onDuplicate}
              />
            ))}
          </div>
        </PreviewDropZone>
      </SortableContext>

      {selectedFields.length > 0 && (
        <div className="pt-5">
          <Button
            className={`w-full bg-gradient-to-r ${gradientClass} text-white font-semibold py-6`}
            onClick={onSubmit}
            disabled={isPending}
          >
            {isPending ? `${submitLabel}…` : submitLabel}
          </Button>
        </div>
      )}
    </div>
  )
}
