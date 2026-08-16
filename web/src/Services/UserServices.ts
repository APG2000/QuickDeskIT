import { type UserProfileProps, type UserResponse } from "@/types/types";
import useAuthStore from "@/Store/auth.store";
import type { TicketFromAPI } from "./TicketService";
import { apiClient } from "@/lib/api-client";
import keycloak from "@/lib/keycloak";
import { da, tr } from "zod/v4/locales";

export const UpdateUserProfile = async (userId: string, updatedData: UserProfileProps) => {
  const payload = { ...updatedData, userId };

  try {
    await apiClient.put(`/users/update`, payload);
    return true;
  } catch (error) {
    throw error
  }
};

export const getUsersByOrgId = async (organization_id: number): Promise<UserResponse[] | null> => {
  try {
    const data = (await apiClient.get(`/users/org/${organization_id}`)) as UserResponse[];

    // Isto é para o admin não se ver a si próprio na lista
    const { user } = useAuthStore.getState();
    return Array.isArray(data)
      ? data.filter((userdata: UserResponse) => user?.userId !== userdata.userID)
      : [];
  } catch (error: any) {
    if (error?.status === 404) return null;
    throw error
  }
};


export const deletUser = async (userId: string): Promise<boolean> => {
  try {
    await apiClient.delete(`/users/delete/${userId}`);
    return true;
  } catch (error) {
    throw error
  }
};
export const sendVerificationEmail = async (userId: string, email: string): Promise<boolean> => {
  try {
    await apiClient.put(`/users/send-verification-email/${userId}`, { email });
    return true;
  } catch (error) {
    throw error;
  }
}



export const updateProfilePicture = async (userId: string, file: File): Promise<boolean> => {
  const formData = new FormData();
  formData.append("file", file); 
  formData.append("user_id", userId);

  try {
    await apiClient.post(`/users/update/profile-pic`, formData);
    return true;
  } catch (error) {
    throw error;
  }
}

export const get_profile_picture = async (userId: string): Promise<string | null> => {
  try {
    const url = `/users/profile-pic?user_id=${encodeURIComponent(userId)}`;
    
    const response = await apiClient.get(url, { 
      responseType: 'blob'
    });

    if (!(response instanceof Blob)) {
      console.error("A resposta não é um objeto Blob.");
      return null;
    }

    return URL.createObjectURL(response);
  } catch (error) {
    return null;
  }
};


export const updateUserRole = async (userId: string, newRole: string): Promise<boolean> => {
  try {
    await apiClient.put(`/users/update/role/${userId}/${newRole}`, {});
    return true;
  } catch (error) {
    console.error("Error updating user role:", error);
    throw error
  }
};

export const fetchAdminTickets = async (orgId: number): Promise<TicketFromAPI[]> => {
  try {
    return (await apiClient.get(`/tickets/organization/${orgId}/all`)) as TicketFromAPI[];
  } catch (error) {
    console.error("Failed to fetch tickets", error);
    throw error
  }
};

export interface WorkerOption {
  id: string;
  name: string;
  email: string;
  active: boolean;
  role: string;
}

function mapUserToWorker(u: UserResponse): WorkerOption {
  const fullName = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return {
    id: u.userID,
    name: fullName || u.username,
    email: u.email ?? "",
    active: u.enabled,
    role: String(u.role),
  };
}

export const fetchOrgWorkers = async (orgId: number): Promise<WorkerOption[]> => {
  const data = (await apiClient.get(`/users/org/${orgId}`)) as UserResponse[];
  return Array.isArray(data) ? data.map(mapUserToWorker).filter((w) => w.active) : [];
};
export const changeUserPassword = async (userId: string): Promise<boolean> => {
  try {
 
    await apiClient.put(`/users/update/password/${userId}`, {});
    return true;
  } catch (error) {
    console.error("Error changing user password:", error);
    throw error;
  }
};



export const updateUserData = async (userId: string, updatedData: Partial<UserResponse>): Promise<boolean> => {
   
  try {
    
    await apiClient.put(`/users/update`, { userId, ...updatedData });
    return true;
  } catch (error) {
    console.error("Error updating user data:", error);
    throw error;
  }
};