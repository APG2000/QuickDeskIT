import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEffect } from 'react';
import type { fieldEditionProps } from '@/types/fieldTypes';
type FieldType = 'text' | 'number' | 'email' | 'checkbox' | 'radio' | 'select' | 'textarea' | 'date' | 'file' | 'phone';

interface FieldCreationData {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  defaultValue?: string;
  options?: string[];
  order?: number;
  description?: string;
}

interface FieldModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (field: fieldEditionProps) => void;
  editingField?: FieldCreationData | null;
  onCancel:() => void;

}

export function EditFieldModal({ open, onOpenChange, onSave, editingField }: FieldModalProps) {
  const [formData, setFormData] = useState<FieldCreationData>({
    name: editingField?.name || '',
    label: editingField?.label || '',
    type: editingField?.type || 'text',
    placeholder: editingField?.placeholder || '',
    required: editingField?.required || false,
    description: editingField?.description || '',
    defaultValue: editingField?.defaultValue || '',
    order: editingField?.order || 0,
  });

  const [options, setOptions] = useState<string[]>(editingField?.options || []);
  const [newOption, setNewOption] = useState('');


  useEffect(() => {
    setFormData({
      name: editingField?.name || '',
      label: editingField?.label || '',
      type: editingField?.type || 'text',
      placeholder: editingField?.placeholder || '',
      required: editingField?.required || false,
      description: editingField?.description || '',
      defaultValue: editingField?.defaultValue || '',
      order: editingField?.order || 0,
    });
    setOptions(editingField?.options || []);
    setNewOption('');
  }, [editingField]);

  const fieldTypes: { value: FieldType; label: string }[] = [
    { value: 'text', label: 'Short Text' },
    { value: 'textarea', label: 'Long Text' },
    { value: 'number', label: 'Number' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
    { value: 'date', label: 'Date' },
    { value: 'select', label: 'Selection (Dropdown)' },
    { value: 'checkbox', label: 'Checkbox' },
    { value: 'radio', label: 'Radio Button' },
    { value: 'file', label: 'File Upload' }
  ];

  const needsOptions = ['select', 'radio'].includes(formData.type);

  const handleAddOption = () => {
    if (newOption.trim()) {
      setOptions([...options, newOption.trim()]);
      setNewOption('');
    }
  };

  const handleRemoveOption = (index: number) => {
    setOptions(options.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (needsOptions && options.length === 0) {
      alert('Adicione pelo menos uma opção para este tipo de campo');
      return;
    }

    onSave({
      ...formData,
      options: needsOptions ? options : undefined
    });
        // Reset form
    setFormData({
      name: '',
      label: '',
      type: 'text',
      placeholder: '',
      required: false,
      description: '',
      defaultValue: '',
      order: 0,
    });
    setOptions([]);
    setNewOption('');
    onOpenChange(false);
  };

  // Generate field name from label
  const handleLabelChange = (label: string) => {
    setFormData({
      ...formData,
      label,
      name: formData.name || label.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit field #{editingField?.name}</DialogTitle>
          <DialogDescription>
            Fill in the details below to edit the  field.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Label */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Field Label *
            </label>
            <Input
              type="text"
              required
              value={formData.label}
              onChange={(e) => handleLabelChange(e.target.value)}
              placeholder="Ex: Full Name, Email, Department"
            />
            <p className="text-xs text-gray-500 mt-1">
              This is the text that will appear as the field label
            </p>
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Technical Name *
            </label>
            <Input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
              placeholder="field_name"
              className="font-mono"
            />
            <p className="text-xs text-gray-500 mt-1">
              Unique identifier for the field (no spaces, use underscore)
            </p>
          </div>

          {/* Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Field Type *
            </label>
            <select
              value={formData.type}
              onChange={(e) => {
                setFormData({ ...formData, type: e.target.value as FieldType });
                setOptions([]);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {fieldTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          {/* Placeholder */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Placeholder
            </label>
            <Input
              type="text"
              value={formData.placeholder}
              onChange={(e) => setFormData({ ...formData, placeholder: e.target.value })}
              placeholder="Example text in the field"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description / Help Text
            </label>
            <Input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Additional information to help the user"
            />
          </div>

          {/* Required */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="required"
              checked={formData.required}
              onChange={(e) => setFormData({ ...formData, required: e.target.checked })}
              className="w-4 h-4 rounded border-gray-300"
            />
            <label htmlFor="required" className="text-sm font-medium text-gray-700">
              Required Field
            </label>
          </div>

          {/* Options (for select and radio) */}
          {needsOptions && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Options *
              </label>
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    type="text"
                    value={newOption}
                    onChange={(e) => setNewOption(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddOption();
                      }
                    }}
                    placeholder="Enter an option"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    onClick={handleAddOption}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add
                  </Button>
                </div>
                
                {options.length > 0 && (
                  <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                    {options.map((option, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-2 bg-white rounded border border-gray-200"
                      >
                        <span className="text-sm text-gray-900">{option}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(index)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                
                {options.length === 0 && (
                  <p className="text-xs text-gray-500">
                    Add at least one option for this field
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Preview */}
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
            <p className="text-sm font-semibold text-gray-700 mb-3">Preview:</p>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {formData.label || 'Field Label'}
              {formData.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            
            {formData.type === 'textarea' ? (
              <textarea
                placeholder={formData.placeholder}
                className="w-full px-3 py-2 border border-gray-300 rounded-md resize-none"
                rows={3}
                disabled
              />
            ) : formData.type === 'select' ? (
              <select className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white" disabled>
                <option>Select...</option>
                {options.map((opt, i) => (
                  <option key={i}>{opt}</option>
                ))}
              </select>
            ) : formData.type === 'checkbox' ? (
              <label className="flex items-center gap-2">
                <input type="checkbox" disabled className="w-4 h-4 rounded border-gray-300" />
                <span className="text-sm">{formData.label}</span>
              </label>
            ) : formData.type === 'radio' ? (
              <div className="space-y-2">
                {options.map((opt, i) => (
                  <label key={i} className="flex items-center gap-2">
                    <input type="radio" name="preview" disabled className="w-4 h-4" />
                    <span className="text-sm">{opt}</span>
                  </label>
                ))}
              </div>
            ) : (
              <Input
                type={formData.type === 'phone' ? 'tel' : formData.type}
                placeholder={formData.placeholder}
                disabled
              />
            )}
            
            {formData.description && (
              <p className="text-xs text-gray-500 mt-2">{formData.description}</p>
            )}
          </div>

          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className='cursor-pointer'
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="bg-black hover:bg-gray-800 text-white cursor-pointer" 
            >
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
