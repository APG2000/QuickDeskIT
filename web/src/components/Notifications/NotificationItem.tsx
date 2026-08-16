import { Trash2, CheckCircle2 } from "lucide-react"
import { type PushNotification } from "@/types/PushNotificationTypes"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useNavigate } from "@tanstack/react-router"

interface NotificationItemProps {
  notification: PushNotification
  onMarkAsRead: (notificationId: number) => void
  onDelete: (notificationId: number) => void
  isLoading?: boolean
  ticketID: number // Optional prop for linking to a ticket
}

export function NotificationItem({
  notification,
  onMarkAsRead,
  onDelete,
  isLoading = false,
  ticketID,
  
}: NotificationItemProps) {
  const timeAgo = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)
    if (diffMins < 1) return "just now"
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    return `${diffDays}d ago`
  }

  const navigate = useNavigate()

  return (
    <div
      className={cn(
        " cursor-pointer flex items-start gap-4 p-4 border-b border-b-border last:border-b-0 transition-all hover:bg-border dark:hover:bg-border",
        
      )}
      onClick={() => {
        if (ticketID != null) {

          onMarkAsRead(notification.id)
          navigate({ to: `/tickets/${ticketID}` })
        }
      }}
    >
      {/* Status indicator */}
      <div className="shrink-0 pt-1">
        {!notification.isRead && (
          <div className="w-3 h-3 bg-card-foreground rounded-full animate-pulse" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-foreground line-clamp-1">
              {notification.title}
            </h3>
            {notification.message && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                {notification.message}
              </p>
            )}
          </div>
        </div>

        {/* Type badge and time */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
         
          <span className="text-xs text-muted-foreground">
            {timeAgo(notification.createdAt)}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {!notification.isRead && (
          <Button
            size="sm"
            variant="ghost"
            
              onClick={(e) => {
                e.stopPropagation()
                onMarkAsRead(notification.id)
              }}
            disabled={isLoading}
            className="h-8 w-8 p-0 cursor-pointer"
            title="Mark as read"
          >
            <CheckCircle2 className="w-4 h-4" />
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(notification.id)
          }}
          disabled={isLoading}
          className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
          title="Delete notification"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}
