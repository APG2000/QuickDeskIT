import { TicketChangeTypeEnum } from "@/enum/TicketChangeTypeEnum"
export const getBadgeVariant = (changeType: TicketChangeTypeEnum | string) => {
  switch (changeType) {
    case TicketChangeTypeEnum.TICKET_CREATED:    return "warning"
    case TicketChangeTypeEnum.TICKET_ASSIGNED:   return "success"
    case TicketChangeTypeEnum.TICKET_CLOSED:     return "destructive"
    case TicketChangeTypeEnum.TICKET_REOPENED:   return "secondary"
    case TicketChangeTypeEnum.STATUS_CHANGED:    return "secondary"
    case TicketChangeTypeEnum.PRIORITY_CHANGED:  return "default"
    case TicketChangeTypeEnum.ASSIGNEE_CHANGED:  return "default"
    default:                  return "default"
  }
}

export const getBadgeLabel = (changeType: TicketChangeTypeEnum | string) => {
  switch (changeType) {
    case TicketChangeTypeEnum.TICKET_CREATED:   return "Ticket Created"
    case TicketChangeTypeEnum.TICKET_ASSIGNED:  return "Ticket Assigned"
    case TicketChangeTypeEnum.TICKET_CLOSED:    return "Ticket Closed"
    case TicketChangeTypeEnum.TICKET_REOPENED:  return "Ticket Reopened"
    case TicketChangeTypeEnum.STATUS_CHANGED:   return "Status Changed"
    case TicketChangeTypeEnum.PRIORITY_CHANGED: return "Priority Changed"
    case TicketChangeTypeEnum.ASSIGNEE_CHANGED: return "Assignee Changed"
    default: return changeType.replace(/_/g, ' ')
  }
}
import {  FileText, Zap, Clock, Sparkles, Lock, RotateCcw, Ban, Flame } from "lucide-react"

export const getStatusConfig = (status: string) => {
    const configs: Record<string, { color: string; icon: any; bgColor: string }> = {
      OPEN: { color: "#3B82F6", icon: FileText, bgColor: "#EFF6FF" },
      IN_PROGRESS: { color: "#F59E0B", icon: Zap, bgColor: "#FEF3C7" },
      PENDING: { color: "#F59E0B", icon: Clock, bgColor: "#FEF3C7" },
      SOLVED: { color: "#10B981", icon: Sparkles, bgColor: "#D1FAE5" },
      RESOLVED: { color: "#10B981", icon: Sparkles, bgColor: "#D1FAE5" },
      CLOSED: { color: "#6B7280", icon: Lock, bgColor: "#F3F4F6" },
      REOPENED: { color: "#8B5CF6", icon: RotateCcw, bgColor: "#EDE9FE" },
      CANCELLED: { color: "#EF4444", icon: Ban, bgColor: "#FEE2E2" },
    }
    return configs[status] || configs["OPEN"]
  }

export  const getPriorityConfig = (priority: string) => {
    const configs: Record<string, { color: string; icon: any; bgColor: string }> = {
      LOW: { color: "#10B981", icon: "▼", bgColor: "#D1FAE5" },
      MEDIUM: { color: "#F59E0B", icon: "●", bgColor: "#FEF3C7" },
      HIGH: { color: "#EF4444", icon: "▲", bgColor: "#FEE2E2" },
      CRITICAL: { color: "#DC2626", icon: Flame, bgColor: "#FEE2E2" },
    }
    return configs[priority] || configs["MEDIUM"]
  }