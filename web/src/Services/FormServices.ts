import type { FormularioCreactionProps } from "@/types/types";
import type { Formulario } from "@/types/types";
import { apiClient } from "@/lib/api-client";

function joinBase(endpoint: string): string {
  const base = (import.meta.env.VITE_API_URL as string) ?? "";
  const b = base.endsWith("/") ? base.slice(0, -1) : base;
  const e = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${b}${e}`;
}

// Usado por componentes que constroem URLs diretas para ficheiros
export const base_file_url = joinBase("/forms/files");

export const get_Form_By_Category = async (
  category: number,
): Promise<Formulario | Formulario[] | null> => {
  try {
    return await apiClient.get<Formulario | Formulario[] | null>(`/forms/category/${category}`);
  } catch (error) {
    console.error("Error fetching forms:", error);
    throw error
  }
};

export const get_form_fields_by_field_id = async (field_id: number) => {
  try {
    return await apiClient.get(`/forms/fields/${field_id}`);
  } catch (error) {
    console.error("Error fetching form fields:", error);
    throw error
  }
};

export const submit_form_response = async (form_response: FormData) => {
  try {
    await apiClient.post("/forms/submissions/upload", form_response);
    return true;
  } catch (error: any) {
    console.error("Error submitting form response:", error);

    throw error
  }
};

export const get_form_submission_by_id = async (submission_id: string) => {
  try {
    return await apiClient.get(`/forms/submissions/${submission_id}`);
  } catch (error) {
    console.error("Error fetching form submission:", error);
    throw error
  }
};

export const get_all_forms = async () => {
  return await apiClient.get("/forms/all");
};

export const create_new_form = async (formData: FormularioCreactionProps) => {
  return await apiClient.post("/forms/create", formData);
};

export const update_form = async (formData: FormularioCreactionProps, formId: string) => {
  return await apiClient.put(`/forms/update/${formId}`, formData);
};

export const delete_form = async (form_id: string) => {
  await apiClient.delete(`/forms/delete/${form_id}`);
  return true;
};
