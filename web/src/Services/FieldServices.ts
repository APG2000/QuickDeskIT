import { apiClient } from "@/lib/api-client";
import type { fieldCreationProps, fieldEditionProps, fieldResponse } from "@/types/fieldTypes";

function joinBase(endpoint: string): string {
  const base = (import.meta.env.VITE_API_URL as string) ?? "";
  const b = base.endsWith("/") ? base.slice(0, -1) : base;
  const e = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${b}${e}`;
}

// Usado pelo upload/download de ficheiros noutros componentes
export const base_file_url = joinBase("/forms/files");

export const get_all_fields = async (): Promise<fieldResponse[]> => {
  try {
    return await apiClient.get<fieldResponse[]>("/forms/fields/all");
  } catch (error) {
    console.error("Error fetching all fields:", error);
    throw error
  }
};

export const create_field = async (field_data: fieldCreationProps) => {
  try {
    return await apiClient.post("/forms/field/create", field_data);
  } catch (error) {
    console.error("Error creating field:", error);
    throw error
  }
};

export const delete_field = async (field_id: string) => {
  try {
    await apiClient.delete(`/forms/fields/${field_id}`);
    return true;
  } catch (error) {
    console.error("Error deleting field:", error);
    throw error
  }
};
export const edit_field = async (field_id: string, updateData: fieldEditionProps) => {
  try {
    await apiClient.put(`/forms/fields/${field_id}`, updateData);
    return true;
  } catch (error) {
    console.error("Error editing field:", error);
    throw error;
  }
};
