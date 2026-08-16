export interface PushNotification {
  id: number;
  userID: string;
  title: string;
  message: string;
  isRead: boolean;
  type: string | null;
  createdAt: string;
  ticketID: number; // Optional property for linking to a ticket
}

export interface UnreadCountResponse {
  count: number;
}

export interface MarkedReadResponse {
  marked_read: number;
}
