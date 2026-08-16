import { apiClient } from "@/lib/api-client";
import { getValidAccessToken } from "@/lib/keycloak";

export interface GdprDeletionLog {
  id: number;
  user_id: string;
  requested_at: string;
  executed_at: string | null;
  tickets_closed: number;
  tickets_anonymized: number;
  messages_anonymized: number;
  attachments_deleted: number;
  notifications_deleted: number;
  status: "pending" | "completed" | "failed";
  error_detail: string | null;
}

export const requestDataDeletion = async (
  userId: string
): Promise<GdprDeletionLog> => {
  try {
    const data = await apiClient.post(`/gdpr/${userId}/anonymize`, {});
    return data as GdprDeletionLog;
  } catch (error) {
    throw error;
  }
};

export const downloadUserData = async (userId: string): Promise<void> => {

  const token = await getValidAccessToken(30);
  const baseUrl = import.meta.env.VITE_API_URL as string;
  const url = `${baseUrl}/gdpr/${userId}/export`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const error = new Error(
      `HTTP ${response.status} ${response.statusText}`
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `quickdesk-data-${userId}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
};