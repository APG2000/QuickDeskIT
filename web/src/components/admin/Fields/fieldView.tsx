import { Trash2, Layout, Plus, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {typeColors, type fieldResponse, type FieldType} from '@/types/fieldTypes';

import { useState } from 'react';
import { EditFieldModal } from './EditFieldModal';

interface FieldViewProps {
  field: fieldResponse;
  handleOpenDeleteFieldModal?: (fieldId: string) => void;
  addToForm?: (fieldId: string) => void;
  onSaveEdit?: (field: fieldResponse) => void;
}

function FieldView ({field, handleOpenDeleteFieldModal, addToForm, onSaveEdit}: FieldViewProps) {
    const [editModalOpen, setEditModalOpen] = useState(false);

    const handleEditClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      setEditModalOpen(true);
    };

    const handleSaveEdit = (editedField: any) => {
      // Garante que o _id do field original seja passado junto
      if (onSaveEdit) onSaveEdit({ ...editedField, _id: field._id });
      setEditModalOpen(false);
    };

    return (
      <div key={field._id} className='flex flex-col p-7 rounded-2xl  cursor-pointer
        bg-white border-gray-200 border hover:border-orange-400 transition-shadow relative'
        onClick={e => {
          if (
            e.target instanceof HTMLElement &&
            (e.target.closest('button') || e.target.closest('a'))
          ) {
            return;
          }
          setEditModalOpen(true);
        }}
      >
      

        <EditFieldModal
          open={editModalOpen}
          onOpenChange={setEditModalOpen}
          editingField={field}
          onSave={handleSaveEdit}
          onCancel={() => setEditModalOpen(false)}
        />
              <div className='pb-3'>
                <div className='flex items-start justify-between'>
                  <div className='flex-1 items-start '>
                    <div className='flex items-center gap-2 mb-2  '>
                      <div className={`${typeColors[field.type]} text-white p-1 min-w-15 text-center rounded-md`}>
                        {field.type}
                      </div>
                      {field.required && (
                        <span className='text-xl text-red-500'>*</span>
                      )}
                    </div>
                    <div className='text-sm font-semibold text-gray-900'>
                      {field.label}
                    </div>
                  </div>
                  <div className='flex items-center gap-5'>
                     <Button 
                    size='icon'
                    variant='ghost'
                    
                    className='h-8 w-8 text-foreground  hover:text-red-600 hover:bg-red-50 cursor-pointer'
                    aria-label={handleOpenDeleteFieldModal ? 'Delete field' : 'Add field to form'}
                    title={handleOpenDeleteFieldModal ? 'Delete field' : 'Add field to form'}

                    
                    onClick={() => {
                      if (handleOpenDeleteFieldModal) {
                        handleOpenDeleteFieldModal(field._id);
                      } else if (addToForm) {
                        addToForm(field._id);
                      }
                    }}
                  >
                    {handleOpenDeleteFieldModal ? <Trash2 className='w-4 h-4 ' /> : <Plus className='scale-150 cursor-pointer' />}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 cursor-pointer  text-blue-600 hover:text-blue-900 focus:ring-2 focus:ring-blue-400 focus:outline-none"
                    onClick={handleEditClick}
                    aria-label="Editar campo"
                    title="Editar campo"
                  >
                    <Pencil className="w-5 h-5" />
                  </Button>

                  </div>
                 
                 
                </div>
              </div>
              
              <div className='flex flex-col gap-4 flex-1'>
                <div className='text-xs font-mono text-gray-400'>{field.name}</div>
                
                {field.description && (
                  <p className='text-sm text-gray-600'>{field.description}</p>
                )}
                
                {field.options && (
                  <div className='flex flex-wrap gap-1.5'>
                    {field.options.slice(0, 3).map((option) => (
                      <span key={option} className='text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded'>
                        {option}
                      </span>
                    ))}
                    {field.options.length > 3 && (
                      <span className='text-xs px-2 py-1 text-gray-400'>
                        +{field.options.length - 3}
                      </span>
                    )}
                  </div>
                )}

        

              </div>
              <div className='flex flex-col items-start  border-t border-gray-200 bg-gray-50 mt-2 pt-4 px-4 w-full p-2 rounded-lg'>
                <div className='flex items-center gap-2 mb-3'>
                  <Layout className='w-4 h-4 text-gray-500' />
                  <span className='text-xs font-semibold text-gray-500 uppercase tracking-wide'>Field Preview</span>
                </div>
                <div className='w-full'>
                  <label className='block font-medium text-gray-700 mb-1 text-sm'>
                    {field.label} {field.required && <span className='text-red-500'>*</span>}
                  </label>

                  {field.type === 'text' && (
                    <Input 
                      type="text"
                      placeholder={field.placeholder}
                      disabled
                      className='w-full border-gray-300 text-sm text-gray-700'
                    />
                  )}

                  {field.type === 'number' && (
                    <Input 
                      type="number"
                      placeholder={field.placeholder}
                      disabled
                      className='w-full border-gray-300 text-sm text-gray-700'
                    />
                  )}

                  {field.type === 'email' && (
                    <Input 
                      type="email"
                      placeholder={field.placeholder}
                      disabled
                      className='w-full border-gray-300 text-sm text-gray-700'
                    />
                  )}

                  {field.type === 'phone' && (
                    <Input 
                      type="tel"
                      placeholder={field.placeholder}
                      disabled
                      className='w-full border-gray-300 text-sm text-gray-700'
                    />
                  )}

                  {field.type === 'date' && (
                    <Input 
                      type="date"
                      disabled
                      className='w-full border-gray-300 text-sm text-gray-700'
                    />
                  )}

                  {field.type === 'checkbox' && (
                    <label className='flex items-center gap-2 cursor-not-allowed'>
                      <input type="checkbox" disabled className='w-4 h-4 rounded border-gray-300'/>
                      <span className='text-sm text-gray-700'>{field.label}</span>
                    </label>
                  )}
                  
                  {field.type === 'radio' && field.options && (
                    <div className='space-y-2'>
                      {field.options.map((option) => (
                        <label key={option} className='flex items-center gap-2 cursor-not-allowed'>
                          <input 
                            type="radio" 
                            name={field.name} 
                            disabled 
                            className='w-4 h-4 border-gray-300'
                          />
                          <span className='text-sm text-gray-700'>{option}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  
                  {field.type === 'select' && field.options && (
                    <select 
                      disabled 
                      className='border border-gray-300 rounded-md p-2 w-full text-gray-700 bg-white'
                    >
                      <option value="">Select...</option>
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                  
                  {field.type === 'textarea' && (
                    <textarea 
                      placeholder={field.placeholder}
                      disabled
                      rows={3}
                      className='w-full border border-gray-300 rounded-md p-2 text-sm text-gray-700 bg-white resize-none'
                    />
                  )}
                  
                  {field.type === 'file' && (
                    <Input 
                      type="file"
                      multiple
                      disabled
                      className='w-full border-gray-300 text-sm text-gray-700'
                    />
                  )}

                </div>
              </div>
        
            </div>
    )
}

export default FieldView