import { apiClient } from "@/lib/api-client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SLAPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface SLARule {
  id: number;
  organizationID: number;
  serviceID: number | null;
  categoryID: number | null;
  priority: SLAPriority;
  firstResponseHours: number;
  resolutionHours: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SLARuleCreate {
  organizationID: number;
  serviceID?: number | null;
  categoryID?: number | null;
  priority: SLAPriority;
  firstResponseHours: number;
  resolutionHours: number;
}

export interface SLARuleUpdate {
  firstResponseHours?: number;
  resolutionHours?: number;
  isActive?: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve o nível de uma regra SLA para apresentação na tabela. */
export function getSLARuleLevel(rule: SLARule): string {
  if (rule.categoryID !== null) return "Category";
  if (rule.serviceID !== null) return "Service";
  return "Organization";
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------

export const getSLARules = async (orgId: number): Promise<SLARule[]> => {
  try {
    return await apiClient.get(`/sla/organization/${orgId}/rules`);
  } catch (error) {
    console.error("Error fetching SLA rules:", error);
    throw error;
  }
};

export const createSLARule = async (
  orgId: number,
  data: SLARuleCreate,
): Promise<SLARule> => {
  try {
    return await apiClient.post(`/sla/organization/${orgId}/rules`, data);
  } catch (error) {
    console.error("Error creating SLA rule:", error);
    throw error;
  }
};

export const updateSLARule = async (
  orgId: number,
  ruleId: number,
  data: SLARuleUpdate,
): Promise<SLARule> => {
  try {
    return await apiClient.patch(
      `/sla/organization/${orgId}/rules/${ruleId}`,
      data,
    );
  } catch (error) {
    console.error("Error updating SLA rule:", error);
    throw error;
  }
};

export const deactivateSLARule = async (
  orgId: number,
  ruleId: number,
): Promise<SLARule> => {
  try {
    return await apiClient.patch(
      `/sla/organization/${orgId}/rules/${ruleId}/deactivate`,
      {},
    );
  } catch (error) {
    console.error("Error deactivating SLA rule:", error);
    throw error;
  }
};

export const reactivateSLARule = async (
  orgId: number,
  ruleId: number,
): Promise<SLARule> => {
  try {
    return await apiClient.patch(
      `/sla/organization/${orgId}/rules/${ruleId}/reactivate`,
      {},
    );
  } catch (error) {
    console.error("Error reactivating SLA rule:", error);
    throw error;
  }
};

export const deleteSLARule = async (
  orgId: number,
  ruleId: number,
): Promise<void> => {
  try {
    await apiClient.delete(`/sla/organization/${orgId}/rules/${ruleId}`);
  } catch (error) {
    console.error("Error deleting SLA rule:", error);
    throw error;
  }
};