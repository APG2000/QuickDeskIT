import { apiClient } from "@/lib/api-client";
import type { PushNotification, UnreadCountResponse, MarkedReadResponse } from "@/types/PushNotificationTypes";

const BASE_ENDPOINT = "/notifications";

export const PushNotificationService = {

    /**
     * Delete all notifications for the current user
     */
    async deleteAllNotifications(): Promise<void> {
      try {
        await apiClient.delete(`${BASE_ENDPOINT}/my/delete-all`);
      } catch (error) {
        throw error;
      }
    },




  /**
   * Get the count of unread notifications for the current user
   */
  async getUnreadCount(): Promise<number> {
    try {
      const response = await apiClient.get<UnreadCountResponse>(`${BASE_ENDPOINT}/my/unread-count`);
      return response.count;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get all notifications for the current user
   */
  async getMyNotifications(): Promise<PushNotification[]> {
    try {
      const notifications = await apiClient.get<PushNotification[]>(`${BASE_ENDPOINT}/my`);
      return notifications;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Mark all notifications as read for the current user
   */
  async markAllAsRead(): Promise<number> {
    try {
      const response = await apiClient.put<MarkedReadResponse>(`${BASE_ENDPOINT}/read-all`, {});
      return response.marked_read;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Mark a specific notification as read
   * @param notificationId - The ID of the notification to mark as read
   */
  async markAsRead(notificationId: number): Promise<PushNotification> {
    try {
      const notification = await apiClient.put<PushNotification>(
        `${BASE_ENDPOINT}/read/${notificationId}`,
        {}
      );
      return notification;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Delete a specific notification
   * @param notificationId - The ID of the notification to delete
   */
  async deleteNotification(notificationId: number): Promise<void> {
    try {
      await apiClient.delete(`${BASE_ENDPOINT}/${notificationId}`);
    } catch (error) {
      throw error;
    }
  },
};
