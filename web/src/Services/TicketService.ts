import { apiClient } from "@/lib/api-client";
import type ticketPriorityTypes from "@/types/ticket"
// ----------------------
// Tipos das respostas
// ----------------------
export interface TicketFromAPI {
  id: number;
  organizationID: number;
  serviceID: number;
  formID: string;
  formSubmissionID: string;
  userID: string;
  assignedTo: string | null;
  ticketStatus: string;
  ticketPriority: string;
  categoryID: number;
  description: string | null;
  createdAt: string;
  updatedAt: string | null;
  closedAt: string | null;
  serviceName?: string;
  categoryName?: string;
  creatorName?: string;
  assignedWorkerName?: string | null;
}

export interface TicketHistoryFromAPI {
  id: number;
  ticketId: number;
  changedBy: string;
  changeType: string;
  oldValue: string | null;
  newValue: string | null;
  changedAt: string;
  changedByName: string;
  assignedWorkerName: string | null;
}

export interface UserFromAPI {
  userID: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role?: string;
}

// ----------------------
// Users
// ----------------------

export const getUserById = async (userId: string): Promise<UserFromAPI | null> => {
  try {
    return await apiClient.get(`/users/${userId}`);
  } catch (error: any) {
    if (error?.status === 404) return null;
    console.error("Error fetching user:", error);
    throw error
  }
};

// ----------------------
// Tickets
// ----------------------

export const getTicketsByUser = async (userId: string): Promise<TicketFromAPI[]> => {
  try {
    return await apiClient.get(`/tickets/user/${userId}/all`);
  } catch (error) {
    console.error("Error fetching tickets by user:", error);
    throw error
  }
};

export const getTicketsByWorkerId = async (workerId: string): Promise<TicketFromAPI[]> => {
  try {
    return await apiClient.get(`/tickets/${workerId}/worker_tickets`);
  } catch (error) {
    console.error("Error fetching tickets:", error);
    throw error
  }
};

export const getTicketById = async (ticketId: number): Promise<TicketFromAPI | null> => {
  try {
    return await apiClient.get(`/tickets/get/${ticketId}`);
  } catch (error: any) {
    if (error?.status === 404) return null;
    console.error("Error fetching ticket:", error);
    throw error
  }
};

export const getTicketHistory = async (ticketId: number): Promise<TicketHistoryFromAPI[]> => {
  try {
    return await apiClient.get(`/tickets/${ticketId}/history`);
  } catch (error: any) {
    if (error?.status === 404) return [];
    console.error("Error fetching ticket history:", error);
    throw error
  }
};

export const getAllTickets = async (org_id: number): Promise<TicketFromAPI[]> => {
  try {
    return await apiClient.get(`/tickets/organization/${org_id}/all`);
  } catch (error) {
    console.error("Error fetching all tickets:", error);
    throw error
  }
};

export const closeTicket = async (ticketId: number, changedBy: string) => {
  try {
    await apiClient.put(`/tickets/${ticketId}/close?changed_by=${encodeURIComponent(changedBy)}`, {});
    return true;
  } catch (error) {
    console.error("Error closing ticket:", error);
    throw error
  }
};

export const reopenTicket = async (ticketId: number, changedBy: string) => {
  try {
    await apiClient.put(`/tickets/${ticketId}/reopen?changed_by=${encodeURIComponent(changedBy)}`, {});
    return true;
  } catch (error) {
    console.error("Error re-opening ticket:", error);
    throw error
  }
};

export const updateTicketPriority = async (
  ticketId: number,
  newPriority: ticketPriorityTypes,
  changedBy: string,
): Promise<void> => {
  try {
    await apiClient.put(`/tickets/${ticketId}/priority`, {
      new_priority: newPriority,
      changed_by: changedBy,
    });
  } catch (error) {
    console.error("Error updating ticket priority:", error);
    throw error;
  }
};

// ORG_ADMIN APIS ---

export const AssignTicketToWorker = async (
  ticketId: number,
  workerId: string,
  assignedWorkerName: string,
  adminName: string,
) => {
  try {
    const payload = {
      ticketId,
      assignedTo: workerId,
      assignedWorkerName,
      adminName,
    };

    await apiClient.put(`/tickets/assign`, payload);
    return true;
  } catch (error) {
    console.error("Error assigning ticket:", error);
    return false;
  }
};
