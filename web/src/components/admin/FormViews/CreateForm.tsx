import * as LucideIcons from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { Input } from '../../ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../ui/dialog'
import { Button } from '../../ui/button'
import type {Service,Category, Formulario} from '@/types/types'
import {ServicesCatalog} from '@/Services/ServicesCatalog'
import CreateFormFinalView from '@/components/admin/FormViews/CreateFormFinalView'
import { motion } from 'framer-motion'
import { get_Form_By_Category } from '@/Services/FormServices'
import { FileText, AlertCircle } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useState as useLocalState } from 'react';
import EditForm from './EditForm'
import { set } from 'zod'

export default function FormManagMent({open,close}:{open:boolean,close:()=>void}) {
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [editForm, setEditForm] = useState<Formulario | null>(null);
  const [ativeStep, setActiveStep] = useState<'servicesStep' | 'categoriesStep' | 'finalStep'>('servicesStep');
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  const {
    data: services = [],
  } = useQuery({
    queryKey: ['services'],
    queryFn: ServicesCatalog,
    enabled: open,
  })

  const {
    data: formCheckData,
    isFetching: checkingForm,
  } = useQuery({
    queryKey: ['formByCategory', selectedCategory?.id],
    queryFn: () => get_Form_By_Category(selectedCategory!.id),
    enabled: !!selectedCategory && ativeStep === 'finalStep',
  })

  // Derive existingForm from query data
  const resolvedExistingForm = (() => {
    if (!formCheckData) return null;
    if (Array.isArray(formCheckData) && formCheckData.length > 0) return formCheckData[0];
    if (!Array.isArray(formCheckData) && formCheckData._id) return formCheckData;
    return null;
  })();


  const handleServiceSelect =(service: Service)=>{
    setSelectedService(service)
    setCategories(service.children)
    setActiveStep('categoriesStep')
  }

  const handleCategorySelect = (category: Category) => {
    setSelectedCategory(category)
    setActiveStep('finalStep')
  }


  const ServiceStep =({services}: {services: Service[]})=>{
    const [searchTerm, setSearchTerm] = useState('');
    const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
       setSearchTerm(e.target.value);
       };

    const filteredServices = services.filter(service =>
      service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      service.description!.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
      <div className="flex flex-col  p-20  ">
        <h2 className='text-2xl font-bold text-slate-900 mb-4'>
          Select or Search for the service 
        </h2>
        <div className="relative w-full max-w-md mb-6 mt-10">
          <Input 
            type="text" 
            placeholder="Search for services... by name or description" 
            className='w-full h-13 border-gray-300 text-sm text-gray-800 mb-6'
            value={searchTerm}
            onChange={handleSearchChange}
            
          />
          
        </div>

        <div className='grid grid-cols-3 gap-5 max-h-[60vh] mb-20 '>
            {filteredServices && filteredServices.length>0 && filteredServices.map((service)=>{
              const IconComponent = (service.icon && (LucideIcons[service.icon as keyof typeof LucideIcons] as React.ComponentType<{ className?: string }>)) || LucideIcons.HelpCircle;
              
              return (
                <motion.div
                  key={service.id}
                  onClick={() => handleServiceSelect(service)}
                  whileHover={{
                    scale: 1.03,
                    boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
                  }}
                  whileTap={{ scale: 0.98 }}
                  className="group p-6 rounded-xl border bg-background hover:border-orange-500 hover:scale-105  shadow-2xl hover:shadow-xl transition-all cursor-pointer "
                >
                  <motion.div
                    className="flex justify-center mb-4"
                    whileHover={{ rotate: 5 }}
                    transition={{ type: "spring", stiffness: 200 }}
                  >
                    <IconComponent className={`${service.color || 'text-orange-600'} h-10 w-10`} />
                  </motion.div>

                  <h3 className="text-lg font-semibold text-gray-800 text-center mb-1">
                    {service.name}
                  </h3>
                  <p className="text-sm text-gray-700 text-center mb-4">
                    {service.description || 'No description available'}
                  </p>
                </motion.div>
              );
            })} 
        </div>

      </div>
        
    )
  }
  // Componente recursivo para mostrar categorias aninhadas
  const CategoryTree: React.FC<{ categories: Category[]; searchTerm: string }> = ({ categories, searchTerm }) => {
    const [expanded, setExpanded] = useLocalState<{ [id: string]: boolean }>({});

    const toggleExpand = (id: string | number) => {
      setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    // Filtra por nome/descrição OU se algum filho casar com o termo
    const filterAndMap = (cats: Category[]): JSX.Element[] => {
      return cats
        .filter(category => {
          const matches =
            category.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (category.description || '').toLowerCase().includes(searchTerm.toLowerCase());
          if (matches) return true;
          // Se algum filho casar, mantém o pai
          if (category.children && category.children.length > 0) {
            return filterAndMap(category.children).length > 0;
          }
          return false;
        })
        .map(category => {
          const IconComponent = (category.icon && (LucideIcons[category.icon as keyof typeof LucideIcons] as React.ComponentType<{ className?: string }>)) || LucideIcons.HelpCircle;
          const isLeaf = !category.children || category.children.length === 0;
          const isExpanded = expanded[category.id];
          return (
            <div key={category.id} className="mb-2 ml-0">
              <motion.div
                onClick={() => {
                  if (isLeaf) {
                    handleCategorySelect(category);
                  } else {
                    toggleExpand(category.id);
                  }
                }}
                whileHover={isLeaf ? { scale: 1.03, boxShadow: "0 10px 25px rgba(0,0,0,0.1)" } : {}}
                whileTap={isLeaf ? { scale: 0.98 } : {}}
                className={`group p-4 rounded-xl border flex items-center hover:border-orange-500 gap-3 overflow-hidden ${isLeaf ? "bg-gray-200 shadow-md hover:shadow-2xl cursor-pointer" : "bg-background cursor-pointer"}`}
                style={{ opacity: isLeaf ? 1 : 0.92, cursor: 'pointer' }}
              >
                {/* Ícone de expandir/recolher para pais */}
                {!isLeaf && (
                  <span className="mr-2 select-none text-lg  font-bold">
                    {isExpanded ? '▼' : '▶'}
                  </span>
                )}
                <IconComponent className={`${category.color || 'text-orange-600'} h-8 w-8`} />
                <div className="flex-1">
                  <h3 className="text-base font-semibold text-gray-800">
                    {category.name}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {category.description || 'No description available'}
                  </p>
                </div>
              </motion.div>
              {/* Renderiza filhos recursivamente, se houver e se expandido */}
              {category.children && category.children.length > 0 && isExpanded && (
                <div className="ml-8 border-l-2 border-orange-200 pl-4 mt-1">
                  {filterAndMap(category.children)}
                </div>
              )}
            </div>
          );
        });
    };
    return <>{filterAndMap(categories)}</>;
  };

  const CategoriesStep = ({ categories }: { categories: Category[] }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
      setSearchTerm(e.target.value);
    };
    return (
      <div className="flex flex-col p-20">
        <h2 className='text-2xl font-bold text-slate-900 mb-4'>
          Select or Search for the categories
        </h2>
        <div className="relative w-full max-w-md mb-6 mt-10">
          <Input
            type="text"
            placeholder="Search for categories... by name or description"
            className='w-full h-13 border-gray-300 text-sm text-gray-700 mb-6'
            value={searchTerm}
            onChange={handleSearchChange}
          />
        </div>
        <div className='max-h-[60vh] overflow-y-auto'>
          <CategoryTree categories={categories} searchTerm={searchTerm} />
        </div>
      </div>
    );
  };
   

  const handleClose = () => {
    setActiveStep('servicesStep')
    setSelectedService(null)
    setSelectedCategory(null)
    close()
  }

  const ExistingFormView = ({ form }: { form: Formulario }) => {
    return (
      <div className="flex flex-col items-center justify-center p-20 min-h-[60vh]">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-2xl w-full bg-background rounded-2xl shadow-xl p-8 border-2 border-border"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 bg-orange-100 rounded-full">
              <FileText className="w-8 h-8 text-orange-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Form Already Exists</h2>
              <p className="text-sm text-gray-500">A form is already configured for this category</p>
            </div>
          </div>

          <div className="bg-muted rounded-lg p-6 mb-6">
            <div className="space-y-3">
              <div>
                <span className="text-sm font-semibold text-gray-700">Form Name:</span>
                <p className="text-lg font-bold text-gray-900 mt-1">{form.name}</p>
              </div>
              {form.description && (
                <div>
                  <span className="text-sm font-semibold text-gray-700">Description:</span>
                  <p className="text-gray-800 mt-1">{form.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-orange-200">
                <div>
                  <span className="text-xs text-gray-500">Service:</span>
                  <p className="font-semibold text-gray-900">{selectedService?.name}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-500">Category:</span>
                  <p className="font-semibold text-gray-900">{selectedCategory?.name}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-orange-100/50 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-foreground">
              <p className="font-semibold mb-1">Note:</p>
              <p>This category already has a form configured. If you need to modify it, please edit the existing form from the Forms Management page.</p>
              <Button 
                  className='cursor-pointer mt-4 hover:bg-orange-600/90'
                  onClick={() => {
                  handleClose();
                  setEditForm({ ...form , serviceName: selectedService!.name,
                  categoryName: selectedCategory!.name,});
                  setEditFormOpen(true);
                  
                }}
              >
                Edit Existing Form
              </Button>
            </div>
          </div>
        </motion.div>
       
      </div>
    )
  }

  return (
    <>
    <Dialog open={open} onOpenChange={(isOpen: boolean) => !isOpen && handleClose()}>
      <DialogContent className="min-h-[90vh] max-h-[90vh] min-w-[120vh] max-w-[100vh] overflow-hidden flex flex-col gap-0 p-0 bg-background">
        <DialogHeader className='px-6 pt-6'>
          <DialogTitle className='text-2xl'>Create New Form</DialogTitle>
          <DialogDescription>
            Create a new form by following the steps below.
          </DialogDescription>
        </DialogHeader>
       
        <div className="flex-1 overflow-y-auto p-6">
          {ativeStep === 'servicesStep' && <ServiceStep services={services} />}
          {ativeStep === 'categoriesStep' && <CategoriesStep categories={categories} />}
          {ativeStep === 'finalStep' && (
            checkingForm ? (
              <div className="flex items-center justify-center min-h-[60vh]">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Checking for existing forms...</p>
                </div>
              </div>
            ) : resolvedExistingForm ? (
              <ExistingFormView form={resolvedExistingForm} />
            ) : (
              <CreateFormFinalView 
                selectedService={selectedService} 
                selectedCategory={selectedCategory}  
                closeCreateFormModal={handleClose} 
              />
            )
          )}
        </div>
        <DialogFooter className="p-6 ">
          <Button 
            className='cursor-pointer '
            variant="secondary" 
            onClick={handleClose}
          >
            Cancel
          </Button>

          {ativeStep !== 'servicesStep' && (
            <Button 
              variant="outline" 
              className="ml-2 cursor-pointer"
              onClick={() => {
                if(ativeStep === 'finalStep'){
                  setActiveStep('categoriesStep')
                }
                else if (ativeStep ==='categoriesStep'){
                  setActiveStep('servicesStep')
                }
              }
              }
            >
              Back
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    {editFormOpen && editForm && (
      <EditForm formulario={editForm} open={editFormOpen} closeModal={() => setEditFormOpen(false)} />
    )}
    </>

  )
}
