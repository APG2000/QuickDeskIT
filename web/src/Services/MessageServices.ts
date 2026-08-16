import { apiClient } from "@/lib/api-client";
import type { MessageCreateType } from "@/types/MessageType";

export const send_message = async (messageFormData: FormData) => {
  try {
    return await apiClient.post("/messages/send", messageFormData);
  } catch (error) {
    console.error("Error sending message:", error);
    throw error
  }
};

export const get_messages_by_ticket = async (ticket_id: number):Promise<MessageCreateType> => {
  try {
    return await apiClient.get(`/messages/ticket/${ticket_id}`);
  } catch (error) {
    console.error("Error fetching messages:", error);
    throw error
  }
};
