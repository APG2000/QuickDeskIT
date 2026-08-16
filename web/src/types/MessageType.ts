import { type UserRolesType } from "./types";

export interface MessageCreateType {
  ticketID: number;
  content: string;
}

export interface Message {
  _id: string;
  ticketID: number;
  senderID: string;
  senderName: string;
  senderRole: keyof UserRolesType | string;
  content: string;
  attachments?: Array<{
    fileKey: string;
    fileName: string;
    mimeType: string;
    size: number;
  }>;
  createdAt: string;
  readAt: string | null;
}