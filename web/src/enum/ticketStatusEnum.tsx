export const TicketStatusEnum = {
  OPEN: "OPEN",
  IN_PROGRESS: "IN_PROGRESS",
  CLOSED: "CLOSED",
  REOPENED: "REOPENED", 
} as const

export const statuses = ["all", ...Object.values(TicketStatusEnum)]

export default TicketStatusEnum
