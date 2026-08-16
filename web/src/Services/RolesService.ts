import { apiClient } from "@/lib/api-client";

export const get_all_roles = async () => {
  try {
    return await apiClient.get("/roles/all");
  } catch (error) {
    console.error("Error fetching all roles:", error);
    throw error
  }
};
