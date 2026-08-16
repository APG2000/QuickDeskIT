import { useDroppable } from '@dnd-kit/core'
import { FileText } from 'lucide-react'

interface PreviewDropZoneProps {
  isEmpty: boolean
  children: React.ReactNode
}

export function PreviewDropZone({ isEmpty, children }: PreviewDropZoneProps) {
  const { setNodeRef, isOver } = useDroppable({ id: 'preview-dropzone' })

  return (
    <div ref={setNodeRef} className="min-h-[120px]">
      {isEmpty ? (
        <div
          className={`flex flex-col items-center justify-center py-16 text-center rounded-xl
            border-2 border-dashed transition-all duration-200
            ${isOver
              ? 'border-blue-400 bg-blue-50'
              : 'border-gray-200 bg-gray-50/50'
            }`}
        >
          <FileText
            className={`w-16 h-16 mb-4 transition-colors ${
              isOver ? 'text-blue-400' : 'text-gray-300'
            }`}
          />
          <p
            className={`font-medium mb-2 transition-colors ${
              isOver ? 'text-blue-600' : 'text-gray-500'
            }`}
          >
            {isOver ? 'Drop here to add!' : 'No fields added yet'}
          </p>
          <p className="text-sm text-gray-400">
            Drag fields here or click the <span className="font-bold">+</span> button
          </p>
        </div>
      ) : (
        children
      )}
    </div>
  )
}
