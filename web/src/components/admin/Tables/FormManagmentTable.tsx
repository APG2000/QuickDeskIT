import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import { Calendar, Edit, Trash2 } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import CreateForm from '../FormViews/CreateForm'
import type { Formulario } from '@/types/types'
import { Input } from '@/components/ui/input'
import EditForm from '@/components/admin/FormViews/EditForm'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { delete_form } from '@/Services/FormServices'
import { toast } from 'sonner'
interface FormManagmentTableProps {
    availableForms: any[];
    isLoading: boolean;
    isError: boolean;
    error: unknown;
    setCreateFormModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
    createFormModalOpen: boolean;
}

function FormManagmentTable(props: FormManagmentTableProps) {
    const [descModalOpen, setDescModalOpen] = useState(false);
    const [descModalContent, setDescModalContent] = useState<string | null>(null);
   
    const queryClient = useQueryClient()

    const {
        availableForms,
        isLoading,
        isError,
        error,
        setCreateFormModalOpen,
        createFormModalOpen
    } = props;

    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState("");
    const itemsPerPage = 10;

    // Filtrar formulários baseado no termo de pesquisa
    const filteredForms = React.useMemo(() => {
        if (!searchTerm) return availableForms || [];
        
        const lowerSearchTerm = searchTerm.toLowerCase();
        return (availableForms || []).filter((form) => {
            return (
                form.name.toLowerCase().includes(lowerSearchTerm) ||
                (form.description && form.description.toLowerCase().includes(lowerSearchTerm))
            );
        });
    }, [searchTerm, availableForms]);


    // Aplicar paginação aos formulários filtrados
    const totalPages = Math.ceil((filteredForms?.length || 0) / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedForms = filteredForms?.slice(startIndex, endIndex) || [];

    const [editFormModalOpen, setEditFormModalOpen] = useState(false);
    const [editFormData, setEditFormData] = useState<Formulario | null>(null);



    const handleEditForm = (form: Formulario) => {
      setEditFormData(form);
      setEditFormModalOpen(true);
    }

    const DeleteFormModal = ({formId, isOpen, close}: {formId: string | null, isOpen: boolean, close: () => void}) => {
        return (
            <Dialog open={isOpen} onOpenChange={(open) => {
                if (!open) close();
            }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete Form</DialogTitle>
                    </DialogHeader>
                

                    <div className='p-6'>
                        <h2 className='text-xl font-semibold mb-4'>Confirm Delete</h2>
                        <p className='mb-6'>Are you sure you want to delete this form? This action cannot be undone.</p>
                        <div className='flex justify-end gap-4'>
                            <Button variant='outline' onClick={close}>Cancel</Button>
                            <Button 
                                variant='destructive' 
                            onClick={() => {
                              if (formId) {
                                deleteFormMutation.mutate(formId);
                                close();
                              }
                            }}
                            >
                                Delete
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        )
    }
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deleteFormId, setDeleteFormId] = useState<string | null>(null);

    const deleteFormMutation = useMutation({
      mutationFn: (formId: string) => delete_form(formId),
      onSuccess: () => {
        toast.success('Form deleted successfully!',{
          style: {
            backgroundColor: 'green',
            color: 'white',
            fontSize: '16px',
          },
        })
        queryClient.invalidateQueries({ queryKey: ['forms'] })
      },
      onError: () => {
        toast.error('Error deleting form.',{
          style: {
            backgroundColor: 'red',
            color: 'white',
            fontSize: '16px',
          },
        })
      }
    })

    const handleDeleteForm = (formId: string) => {
      setDeleteFormId(formId);
      setDeleteModalOpen(true);
    }

    // const deleteFormMutation = useMutation({
    //     mutationFn: (formId: string) => delete_form(formId),
    //     onSuccess: () => {
    //         toast.success('Form deleted successfully!',{
    //             style: {
    //              backgroundColor: 'green',
    //             color: 'white',
    //             fontSize: '16px',
    //         },
    //         })
    //         queryClient.invalidateQueries({ queryKey: ['forms'] })

            
    //     },
    //     onError: () => {
    //         toast.error('Error deleting form.',{
    //             style: {
    //              backgroundColor: 'red',
    //             color: 'white',
    //             fontSize: '16px',
    //         },
    //         })
    //     }
    // })





    // Resetar página quando filtrar
   
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);
    return (
        <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Forms</CardTitle>
                    <CardDescription>Manage all available forms</CardDescription>
                  </div>
                  <Button onClick={() => setCreateFormModalOpen(true)}>
                    Create New Form
                  </Button>
                  
                </div>
              </CardHeader>
              
              <CardContent>
                {isLoading && (
                  <div className="text-center py-8">
                    <p className="text-gray-500">A carregar formulários...</p>
                  </div>
                )}

                {isError && (
                  <div className="text-center py-8">
                    <p className="text-red-500">
                      Erro ao carregar formulários: {(error as Error).message}
                    </p>
                  </div>
                )}

                {!isLoading && availableForms?.length === 0 && (
                  <div className="text-center py-8">
                    <p className="text-gray-500">Não existem formulários.</p>
                  </div>
                )}

                {!isLoading && availableForms && availableForms.length > 0 && (
                  <>
                    <div className="mb-4">
                      <Input 
                        placeholder="Search forms by name or description" 
                        className="p-5 w-full max-w-sm" 
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                    
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead>Service</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Created At</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedForms.map((form: Formulario) => (
                          <TableRow key={form._id}>
                            <TableCell className="font-medium">{form.name}</TableCell>
                            <TableCell className="text-gray-600">
                              {form.description && form.description.length > 50 ? (
                                <>
                                  {form.description.slice(0, 50)}...
                                  <Button variant="link" size="sm" className="ml-1 p-0 h-auto text-blue-600" onClick={() => { setDescModalContent(form.description); setDescModalOpen(true); }}>
                                    Read more
                                  </Button>
                                </>
                              ) : (
                                form.description || '—'
                              )}
                            </TableCell>
                                  {/* Modal para ler descrição completa */}
                                  <Dialog open={descModalOpen} onOpenChange={open => { if (!open) setDescModalOpen(false); }}>
                                    <DialogContent>
                                      <DialogHeader>
                                        <DialogTitle>Complete Description</DialogTitle>
                                        <DialogDescription>
                                          {descModalContent}
                                        </DialogDescription>
                                      </DialogHeader>
                                      <div className="flex justify-end mt-4">
                                        <Button variant="outline" onClick={() => setDescModalOpen(false)}>Fechar</Button>
                                      </div>
                                    </DialogContent>
                                  </Dialog>
                            <TableCell>{form.serviceName || '—'}</TableCell>
                            <TableCell>{form.categoryName || '—'}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2 font-bold text-gray-500">
                                <Calendar className="w-4 h-4" />
                                {new Date(form.createdAt).toLocaleDateString('pt-PT')}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Button variant="ghost" size="sm" aria-label={`Edit form ${form.name}`}
                                    onClick={() => handleEditForm(form)}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="sm" aria-label={`Delete form ${form.name}`}
                                    onClick={() => handleDeleteForm(form._id)}
                                >
                                  <Trash2 className="w-4 h-4 text-red-500" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    {/* Paginação */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between mt-4">
                        <p className="text-sm text-gray-500">
                          Showing {startIndex + 1} to {Math.min(endIndex, filteredForms.length)} of {filteredForms.length} forms
                          {searchTerm && ` (filtered from ${availableForms.length} total)`}
                        </p>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                          >
                            Previous
                          </Button>
                          <div className="flex items-center gap-1">
                            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                              <Button
                                key={page}
                                variant={currentPage === page ? "default" : "outline"}
                                size="sm"
                                aria-label={`Go to page ${page}`}
                                onClick={() => setCurrentPage(page)}
                              >
                                {page}
                              </Button>
                            ))}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>

              <CreateForm
                open={createFormModalOpen}
                close={() => setCreateFormModalOpen(false)}
              />

              {editFormData && (
                <EditForm
                        closeModal={() => setEditFormModalOpen(false)}
                        open={editFormModalOpen}
                        formulario={editFormData}
                    />
              )}

              <DeleteFormModal formId={deleteFormId} isOpen={deleteModalOpen} close={() => setDeleteModalOpen(false)} />
              
            
            </Card>
    )
}

export default FormManagmentTable