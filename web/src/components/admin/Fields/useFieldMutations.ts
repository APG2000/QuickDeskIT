import { useMutation, useQueryClient } from '@tanstack/react-query';
import { create_field, edit_field, delete_field } from '@/Services/FieldServices';
import type { fieldCreationProps } from '@/types/fieldTypes';
import { toast } from 'sonner';

export function useFieldMutations() {
  const queryClient = useQueryClient();

  const createFieldMutation = useMutation({
    mutationFn: create_field,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fields'] });
      toast.success('Field created successfully!', {
        style: {
          backgroundColor: 'green',
          color: 'white',
          fontSize: '16px',
        },
      });
    },
    onError: () => {
      toast.error('Error Creating Field', {
        style: {
          backgroundColor: 'red',
          color: 'white',
          fontSize: '16px',
        },
      });
    },
  });

  const editFieldMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: fieldCreationProps }) => edit_field(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fields'] });
      toast.success('Field edited successfully!', {
        style: {
          backgroundColor: 'green',
          color: 'white',
          fontSize: '16px',
        },
      });
    },
    onError: () => {
      toast.error('Error editing Field', {
        style: {
          backgroundColor: 'red',
          color: 'white',
          fontSize: '16px',
        },
      });
    },
  });

  const deleteFieldMutation = useMutation({
    mutationFn: delete_field,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fields'] });
      toast.success('Field deleted successfully!', {
        style: {
          backgroundColor: 'green',
          color: 'white',
          fontSize: '16px',
        },
      });
    },
    onError: () => {
      toast.error('Error deleting Field', {
        style: {
          backgroundColor: 'red',
          color: 'white',
          fontSize: '16px',
        },
      });
    },
  });

  return { createFieldMutation, editFieldMutation, deleteFieldMutation };
}