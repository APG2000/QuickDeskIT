import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { fieldResponse } from '@/types/fieldTypes'

interface FieldPreviewRendererProps {
  field: fieldResponse
}

export function FieldPreviewRenderer({ field }: FieldPreviewRendererProps) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-gray-800">
        {field.label}
        {field.required && <span className="text-red-500 ml-1">*</span>}
      </label>

      {field.description && (
        <p className="text-xs text-gray-500">{field.description}</p>
      )}

      {(field.type === 'text' ||
        field.type === 'email' ||
        field.type === 'number' ||
        field.type === 'phone') && (
        <Input
          type={field.type === 'phone' ? 'tel' : field.type}
          placeholder={field.placeholder ?? `Enter ${field.label.toLowerCase()}...`}
          disabled
          className="bg-white"
        />
      )}

      {field.type === 'textarea' && (
        <Textarea
          placeholder={field.placeholder ?? `Enter ${field.label.toLowerCase()}...`}
          disabled
          rows={3}
          className="bg-white resize-none"
        />
      )}

      {field.type === 'select' && (
        <select
          disabled
          className="w-full border border-gray-300 rounded-md p-2 bg-white text-gray-500"
        >
          <option>Select an option...</option>
          {field.options?.map((opt: string) => (
            <option key={opt}>{opt}</option>
          ))}
        </select>
      )}

      {field.type === 'radio' && field.options && (
        <div className="space-y-2">
          {field.options.map((opt: string) => (
            <label key={opt} className="flex items-center gap-2 text-sm text-gray-700">
              <input type="radio" disabled className="w-4 h-4" />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      )}

      {field.type === 'checkbox' && (
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" disabled className="w-4 h-4 rounded border-gray-300" />
          <span>{field.label}</span>
        </label>
      )}

      {field.type === 'date' && (
        <Input type="date" disabled className="bg-white" />
      )}

      {field.type === 'file' && (
        <Input
          type="file"
          multiple
          disabled
          className="w-full border-gray-300 text-sm text-gray-700"
        />
      )}
    </div>
  )
}
