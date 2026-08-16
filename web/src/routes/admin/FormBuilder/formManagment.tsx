import { createFileRoute } from '@tanstack/react-router'
import { FieldManagmentPage } from '@/components/admin/Fields/FieldManagment'
import {  useState } from 'react';
import { FileText, Layers, Calendar, Edit, Trash2 } from 'lucide-react';

import { get_all_forms } from '@/Services/FormServices';
import { useQuery } from '@tanstack/react-query';
import FormManagmentTable from '@/components/admin/Tables/FormManagmentTable';
export const Route = createFileRoute('/admin/FormBuilder/formManagment')({
  component: RouteComponent,
})
function RouteComponent() {
  const [activeTab, setActiveTab] = useState<'fields' | 'forms'>('forms');
  const [createFormModalOpen, setCreateFormModalOpen] = useState(false);
  
  const {
    data: availableForms,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['forms'],
    queryFn: get_all_forms,
    staleTime: 1000 * 60, // 1 minuto
  });

  // Paginação

  return (
    <div className='min-h-screen w-full'>
      <div className='mx-auto px-6 py-8'>
        {/* Header */}
        <div className='mb-8'>
          <h1 className='text-3xl font-bold text-gray-900'>Form Builder</h1>
          <p className='text-gray-500 mt-2'>Manage your forms and custom fields</p>
        </div>

        {/* Tabs */}
        <div className='bg-white rounded-lg shadow-sm border border-gray-200 p-1.5 inline-flex gap-1 mb-8'>
          <button
            onClick={() => setActiveTab('forms')}
            className={`cursor-pointer flex items-center gap-2 px-6 py-3 rounded-md font-medium text-sm
              ${activeTab === 'forms'
                ? 'bg-black text-white'
                : 'text-gray-600 hover:bg-gray-50'
              }`}
          >
            <FileText className='w-4 h-4' />
            Form Management
          </button>

          <button
            onClick={() => setActiveTab('fields')}
            className={`cursor-pointer flex items-center gap-2 px-6 py-3 rounded-md font-medium text-sm
              ${activeTab === 'fields'
                ? 'bg-black text-white'
                : 'text-gray-600 hover:bg-gray-50'
              }`}
          >
            <Layers className='w-4 h-4' />
            Field Management
          </button>
        </div>

        {/* Content */}
        <div>
          {activeTab === 'fields' && <FieldManagmentPage />}

          {activeTab === 'forms' && <FormManagmentTable availableForms={availableForms} isLoading={isLoading}
            isError={isError} error={error} createFormModalOpen={createFormModalOpen} setCreateFormModalOpen={setCreateFormModalOpen}
          />
          }
        </div>
      </div>
    </div>
  );
}
