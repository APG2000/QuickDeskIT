import { apiClient } from "@/lib/api-client";
import type { Service } from "@/types/types";

const SERVICES_CATEGORIES_API = "/services/org/1/all";

export const ServicesCatalog = async (): Promise<Service[]> => {
  try {
    
    return await apiClient.get<Service[]>(SERVICES_CATEGORIES_API);
  } catch (error) {
    console.error("Error fetching services:", error);
    throw error
  }
};

export interface UpdateServiceProps {
  id: number;
  name?: string;
  description?: string;
}
export interface CreateServiceProps {
  organizationID?: number;
  name: string;
  description: string;
  icon?: string;
  color?: string;
}

export const updateService = async (payload: UpdateServiceProps) => {
  return await apiClient.put(`/services/update/${payload.id}`, payload);
};

export const createService = async (payload: CreateServiceProps) => {
  return await apiClient.post(`/services/create`, payload);
};

export const deleteService = async (serviceId: number) => {
  return await apiClient.delete(`/services/delete_service/${serviceId}`);
};
