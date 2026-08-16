export default interface TicketType {
  id: number
  organizationID: number
  serviceID: number
  formID: string
  formSubmissionID: string
  userID: string
  assignedTo: string | null
  ticketStatus: string
  ticketPriority: string
  categoryID: number
  description: string | null
  createdAt: string
  updatedAt: string | null
  closedAt: string | null
  serviceName: string
  categoryName: string
  creatorName: string
  assignedWorkerName: string | null
}

