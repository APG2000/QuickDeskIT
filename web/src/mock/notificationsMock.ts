// notificationsMock.ts

export type NotificationType =
  | "ticket"
  | "service"
  | "system"
  | "warning";

export interface NotificationItem {
  id: string;
  title: string;
  message?: string;
  type: NotificationType;
  createdAt: string;   // ISO string (recomendado p/ backend)
  read: boolean;
}

export const notificationsMock: NotificationItem[] = [
  {
    id: "1",
    title: "Ticket #123 has been resolved",
    message: "Your ticket was completed successfully.",
    type: "ticket",
    createdAt: "2025-01-24T10:15:00Z",
    read: false,
  },
  {
    id: "2",
    title: "New service request created",
    message: "A new service request has been submitted.",
    type: "service",
    createdAt: "2025-01-24T07:22:00Z",
    read: false,
  },
  {
    id: "3",
    title: "Reminder: complete your profile",
    message: "Your profile is incomplete. Update your information.",
    type: "system",
    createdAt: "2025-01-23T18:00:00Z",
    read: true,
  },
  {
    id: "4",
    title: "System maintenance scheduled",
    message: "Maintenance will occur on Jan 30 from 1 AM to 3 AM.",
    type: "system",
    createdAt: "2025-01-22T12:30:00Z",
    read: true,
  },
  {
    id: "5",
    title: "Warning: Unusual login activity",
    message: "We detected a login from a new device.",
    type: "warning",
    createdAt: "2025-01-21T09:45:00Z",
    read: true,
  },  
];
