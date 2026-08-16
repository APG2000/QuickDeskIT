import { apiClient } from "@/lib/api-client";
import type { UserNotificationsSettingsResponse,UserNotificationsSettingsUpdate } from "@/types/NotificationsSettingsTypes";
const USER_NOTIFICATIONS_SETTINGS_API = "/user-notifications-settings";

export const getUserNotificationsSettings = async (userId: string): Promise<UserNotificationsSettingsResponse> => {
  try {
    const response = await apiClient.get<UserNotificationsSettingsResponse>(`${USER_NOTIFICATIONS_SETTINGS_API}/${userId}`);
    return response;
  } catch (error: any) {

    console.error("Error fetching user notifications settings:", error);
    throw error;
  }
};

export const updateUserNotificationsSettings = async (
  userId: string,
  settingsUpdate: Partial<UserNotificationsSettingsUpdate>
): Promise<UserNotificationsSettingsResponse> => {
  try {
    const response = await apiClient.put<UserNotificationsSettingsResponse>(`${USER_NOTIFICATIONS_SETTINGS_API}/${userId}`, settingsUpdate);
    return response;
  } catch (error) {
    console.error("Error updating user notifications settings:", error);
    throw error;
  }
};