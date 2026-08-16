export type FieldType = 'text' | 'number' | 'email' | 'checkbox' | 'radio' | 'select' | 'textarea' | 'date' | 'file' | 'phone';

export interface fieldCreationProps {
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
export interface fieldEditionProps {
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

export interface fieldResponse{
  _id: string;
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

export const typeColors: Record<FieldType, string> = {
  text: 'bg-blue-500',
  number: 'bg-purple-500',
  email: 'bg-green-500',
  checkbox: 'bg-orange-500',
  radio: 'bg-pink-500',
  select: 'bg-indigo-500',
  textarea: 'bg-teal-500',
  date: 'bg-red-500',
  file: 'bg-yellow-500',
  phone: 'bg-cyan-500'
};
