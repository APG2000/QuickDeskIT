import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Clock } from 'lucide-react'
import {  type TicketHistoryFromAPI } from '@/Services/TicketService'
import { getBadgeVariant, getBadgeLabel } from '@/consts/ticketColorsConfig'
import { TicketChangeTypeEnum } from '@/enum/TicketChangeTypeEnum'
import useAuthStore from '@/Store/auth.store'
import { USER_ROLES } from '@/consts/userRolesConsts'

interface TicketHistoryProps {
  history: TicketHistoryFromAPI[]
}


const formatDate = (dateString: string | null) => {
  if (!dateString) return 'N/A'
  return new Date(dateString).toLocaleDateString('en-US', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

// getBadgeVariant and getBadgeLabel moved to ticketColorsConfig

function HistoryEntryDetails({ entry }: { entry: TicketHistoryFromAPI }) {
  const Row = ({ label, value }: { label: string; value: string | null | undefined }) =>
    value ? (
      <p className="text-sm">
        <span className="font-semibold">{label}: </span>
        <span className="font-light">{value}</span>
      </p>
    ) : null

  switch (entry.changeType) {
    case TicketChangeTypeEnum.TICKET_CREATED:
      return <Row label="Created by" value={entry.changedByName} />

    case TicketChangeTypeEnum.TICKET_ASSIGNED:
      return (
        <>
          <Row label="Assigned to" value={entry.assignedWorkerName} />
          <Row label="Assigned by" value={entry.changedByName} />
        </>
      )

    case TicketChangeTypeEnum.ASSIGNEE_CHANGED:
      return (
        <>
          <Row label="New assignee" value={entry.newValue} />
          <Row label="Old assignee" value={entry.oldValue} />
          <Row label="Assigned by"   value={entry.changedByName} />
        </>
      )

    case TicketChangeTypeEnum.STATUS_CHANGED:
      return (
        <>
          <Row label="New status" value={entry.newValue} />
          <Row label="Old status" value={entry.oldValue} />
          <Row label="Changed by" value={entry.changedByName} />
        </>
      )

    case TicketChangeTypeEnum.PRIORITY_CHANGED:
      return (
        <>
          <Row label="New priority" value={entry.newValue} />
          <Row label="Old priority" value={entry.oldValue} />
          <Row label="Changed by"  value={entry.changedByName} />
        </>
      )

    case TicketChangeTypeEnum.TICKET_CLOSED:
      return <Row label="Closed by" value={entry.changedByName} />

    case TicketChangeTypeEnum.TICKET_REOPENED:
      return <Row label="Reopened by" value={entry.changedByName} />

    default:
      return (
        <>
          {entry.newValue && <Row label="New value" value={entry.newValue} />}
          {entry.oldValue && <Row label="Old value" value={entry.oldValue} />}
          <Row label="By" value={entry.changedByName} />
        </>
      )
  }
}

export default function TicketHistory({ history }: TicketHistoryProps) {
  const { user } = useAuthStore()

  return (
    <div className="flex flex-col w-full items-start gap-4">
      <div className='flex flex-row items-center gap-2'>
        <Clock className="h-5 w-5" />
        <h1 className="text-lg font-bold">Ticket History</h1>
      </div>

      {history.length === 0 ? (
        <Card className="border border-gray-200 rounded-xl p-4 bg-gray-50">
          <p className="text-foreground font-light text-sm">No history available for this ticket.</p>
        </Card>
      ) : (
        <div className="w-full flex flex-col items-center">
          <div className="relative w-full max-w-xl">
            <div className="absolute left-[3px] top-0 bottom-0 w-0.5 bg-orange-500" />
            <div className="space-y-2">
              {history.map((entry) => {
                // Esconder PRIORITY_CHANGED para utilizadores normais
                if (entry.changeType === TicketChangeTypeEnum.PRIORITY_CHANGED && user!.role === USER_ROLES.USER) {
                  return null
                }

                return (
                  <div key={entry.id} className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-orange-500 shrink-0 z-10" />
                    <Card className="border rounded-xl p-4 text-foreground shadow-xl flex-1">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold">{formatDate(entry.changedAt)}</span>
                          <Badge variant={getBadgeVariant(entry.changeType) as any}>
                            {getBadgeLabel(entry.changeType)}
                          </Badge>
                        </div>
                        <HistoryEntryDetails entry={entry} />
                      </div>
                    </Card>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}