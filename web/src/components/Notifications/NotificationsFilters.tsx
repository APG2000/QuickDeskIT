import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const NOTIFICATION_TYPES = [
  { value: "all", label: "All" },
  { value: "ticket.created", label: "Ticket Created" },
  { value: "ticket.assigned", label: "Assigned" },
  { value: "ticket.status_changed", label: "Status Changed" },
  { value: "ticket.priority_changed", label: "Priority Changed" },
  { value: "ticket.closed", label: "Closed" },
  { value: "ticket.reopened", label: "Reopened" },
  {value:"message.sent", label: "Message Update"},
]

interface NotificationsFiltersProps {
  selectedType: string
  onTypeChange: (type: string) => void
  onShowUnreadOnly: boolean
  onToggleUnreadOnly: () => void
}

export function NotificationsFilters({
  selectedType,
  onTypeChange,
  onShowUnreadOnly,
  onToggleUnreadOnly,
}: NotificationsFiltersProps) {
  return (
    <div className="mb-6 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Filter by type</h3>
        <div className="flex flex-wrap gap-2">
          {NOTIFICATION_TYPES.map((type) => (
            <Button
              key={type.value}
              variant={selectedType === type.value ? "default" : "outline"}
              size="sm"
              onClick={() => onTypeChange(type.value)}
              className={cn(
                "text-xs",
                selectedType === type.value &&
                  "bg-orange-600 hover:bg-orange-700 text-white border-orange-600"
              )}
            >
              {type.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant={onShowUnreadOnly ? "default" : "outline"}
          size="sm"
          onClick={onToggleUnreadOnly}
          className={cn(
            "text-xs",
            onShowUnreadOnly &&
              "bg-orange-600 hover:bg-orange-700 text-white border-orange-600"
          )}
        >
          {onShowUnreadOnly ? "✓" : ""} Show unread only
        </Button>
      </div>
    </div>
  )
}
