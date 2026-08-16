import type { Category } from "@/types/types"
import { TicketPriorityEnum } from "@/enum/ticketPriorityEnum";
import { apiClient } from "@/lib/api-client";

export const get_category_by_id = async (categoryId: number): Promise<Category> => {
  return await apiClient.get<Category>(`/categories/${categoryId}`);
};

export const get_categories = async () => {
  return await apiClient.get("/categories/all");
};

export const create_category = async (payload: {
  serviceID: number;
  parentID?: number;
  name: string;
  description?: string;
  defaultTicketPriority?: TicketPriorityEnum;
}) => {
  return await apiClient.post("/categories/create", payload);
};

export const update_category = async (payload: {
  id: number;
  parentID?: number;
  name?: string;
  description?: string;
  defaultTicketPriority?: TicketPriorityEnum;
}) => {
  return await apiClient.put("/categories/update", payload);
};

export async function delete_category(categoryId: number): Promise<void> {
  await apiClient.delete(`/categories/delete/${categoryId}`);
}
