
import { Input } from '@/components/ui/input';
import { createFileRoute } from '@tanstack/react-router'
import { Search, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEffect, useState, useMemo } from 'react';
import { FieldModal } from '@/components/admin/Fields/FieldModal';
import type { fieldCreationProps ,FieldType,fieldResponse} from '@/types/fieldTypes';
import { get_all_fields } from '@/Services/FieldServices';
import { toast } from 'sonner';
import { DeleteFieldModal } from '@/components/admin/Fields/DeleteFieldModal';
import { set } from 'zod';
import {typeColors} from '@/types/fieldTypes';
import FieldView from './fieldView';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { de } from 'zod/v4/locales';
import { EditFieldModal } from './EditFieldModal';
import { useFieldMutations } from './useFieldMutations';
export  function FieldManagmentPage() {
  const [newFieldModalOpen, setNewFieldModalOpen] = useState(false);
  // removed unused allFields state; use query `fieldData` directly
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);

  const [deleteFieldID, setDeleteFieldID] = useState<string | null>(null);
  const [deleteFieldModalOpen, setDeleteFieldModalOpen] = useState(false);

  const [editingField, setEditingField] = useState<fieldCreationProps | null>(null);


  const {
        data: fieldData = [],
    } = useQuery({
        queryKey: ['fields'],
        queryFn: get_all_fields,
        staleTime: 1000 * 60 * 5,
    })
 
  const { createFieldMutation, editFieldMutation, deleteFieldMutation } = useFieldMutations();


  const handleDeleteField = (fieldId: string) => async () => {
    deleteFieldMutation.mutate(fieldId);
    setDeleteFieldModalOpen(false);
    setDeleteFieldID(null);
  }

  const handleSaveField = (field: fieldCreationProps) => {
    
    createFieldMutation.mutate(field);
    setNewFieldModalOpen(false);
    setEditingField(null);
  }

  const handleSearchField = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    setCurrentPage(1); // Reset to first page on search
  }


  const filteredFields = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return fieldData;
    return (fieldData || []).filter((field) => {
      return (
        field.name.toLowerCase().includes(q) ||
        (field.label && field.label.toLowerCase().includes(q)) ||
        (field.type && field.type.toLowerCase().includes(q)) ||
        (field.description && field.description.toLowerCase().includes(q))
      );
    });
  }, [fieldData, searchQuery]);

  // Pagination calculations
  const paginatedFields = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredFields.slice(startIndex, endIndex);
  }, [filteredFields, currentPage, itemsPerPage]);

  const totalPages = useMemo(() => {
    return Math.ceil((filteredFields?.length || 0) / itemsPerPage);
  }, [filteredFields.length, itemsPerPage]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  



  const handleOpenDeleteFieldModal = (fieldID: string) => {
    setDeleteFieldID(fieldID);
    setDeleteFieldModalOpen(true);
  }



  

  return (
    <div className='min-h-screen p-6'>
      <div className='max-w-7xl mx-auto'>
        
        <div className='flex items-center justify-between mb-8'>
          <div>
            <h1 className='text-2xl font-bold text-gray-900'>Fields</h1>
            <p className='text-sm text-gray-500 mt-1'>
              {fieldData.length} {fieldData.length === 1 ? 'field' : 'fields'} total
              {totalPages > 0 && ` • Page ${currentPage} of ${totalPages}`}
            </p>
          </div>
          <div className='flex items-center gap-3'>
            <select 
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className='cursor-pointer px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-orange-500'
            >
              <option value={6}>6 per page</option>
              <option value={9}>9 per page</option>
              <option value={12}>12 per page</option>
              <option value={24}>24 per page</option>
            </select>
            <Button className='cursor-pointer bg-black hover:bg-gray-800 text-white h-9 px-4'
              onClick={()=>{
                setNewFieldModalOpen(!newFieldModalOpen)
              }}
            >
              <Plus className='w-4 h-4 mr-2' />
              New Field
            </Button>
          </div>
        </div>

        <div className='relative mb-6'>
          <Search className='absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4' />
          <Input 
            className='pl-9 h-10 bg-white border-gray-200' 
            placeholder='Search by name, label, type or description'
            value={searchQuery}
            onChange={handleSearchField}
          />
        </div>

        {filteredFields.length === 0 && fieldData.length > 0 && (
          <div className='text-center py-12'>
            <p className='text-gray-500 text-lg'>No fields found</p>
            <p className='text-gray-400 text-sm mt-2'>Try adjusting your search</p>
          </div>
        )}

        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'>
          {paginatedFields.map((field) => (
            <FieldView 
              key={field._id} 
              field={field} 
              handleOpenDeleteFieldModal={handleOpenDeleteFieldModal}
              onSaveEdit={(editedField) => {
                if (editedField && editedField._id) {
                  const { _id, ...data } = editedField;
                  editFieldMutation.mutate({ id: _id, data });
                }
              }}
            />
          ))}
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className='flex items-center justify-between mt-8 border-t border-gray-200 pt-6'>
            <div className='text-sm text-gray-600'>
              Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, fieldData.length)} of {fieldData.length} fields
            </div>
            
            <div className='flex items-center gap-2'>
              <Button
                variant='outline'
                size='sm'
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className={`h-9 px-3 ${currentPage === 1 ? "opacity-50 cursor-not-allowed" : " cursor-pointer"}`}
              >
                <ChevronLeft className='w-4 h-4 mr-1 ${}' />
                Previous
              </Button>

              <div className='flex gap-1'>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                  // Show first page, last page, current page, and pages around current
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? 'default' : 'outline'}
                        size='sm'
                        aria-label={`Go to page ${page}`}
                        onClick={() => handlePageChange(page)}
                        className={`h-9 w-9 p-0 ${
                          currentPage === page 
                            ? 'bg-black text-white hover:bg-gray-800 cursor-pointer' 
                            : 'cursor-pointer'
                        }`}
                      >
                        {page}
                      </Button>
                    );
                  } else if (
                    page === currentPage - 2 ||
                    page === currentPage + 2
                  ) {
                    return <span key={page} className='px-2 text-gray-400'>...</span>;
                  }
                  return null;
                })}
              </div>

              <Button
                variant='outline'
                size='sm'
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className={`h-9 px-3 ${currentPage === totalPages ? "opacity-50 cursor-not-allowed" : " cursor-pointer"}`}
              >
                Next
                <ChevronRight className='w-4 h-4 ml-1' />
              </Button>
            </div>
          </div>
        )}
      </div>
      
      <FieldModal 
        open={newFieldModalOpen} 
        onOpenChange={setNewFieldModalOpen}
        onSave={handleSaveField}
        editingField={editingField}

      />
      <DeleteFieldModal
        open={deleteFieldModalOpen}
        cancel={()=>setDeleteFieldModalOpen(false)}
        confirm={handleDeleteField(deleteFieldID!)}
        fielID={deleteFieldID!}
        field_name={fieldData.find(f=>f._id===deleteFieldID)?.name || ''}
      />

      
    </div>
  );
}