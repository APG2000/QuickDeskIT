import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { is } from "zod/v4/locales"

interface NotificationsHeaderProps {
  unreadCount: number
  totalCount: number
  onMarkAllAsRead: () => void
  isLoading?: boolean
  deleteAll?: () => void
  isDeletingAllPending?: boolean
  isDeletingPending?: boolean

}

export function NotificationsHeader({
  unreadCount,
  totalCount,
  onMarkAllAsRead,
  isLoading = false,
  deleteAll,
  isDeletingAllPending = false,
}: NotificationsHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 border-b border-border bg-card">
      <div className="flex items-center gap-3">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Notifications</h2>
          {unreadCount > 0 && (
            <p className="text-sm text-muted-foreground mt-1">
              {unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}
            </p>
          )}
        </div>
       
      </div>

        <div className="flex flex-col gap-2 md:flex-row ">
            
             {totalCount > 0 && unreadCount > 0 && (
            
            <Button
                    variant="outline"
                    size="sm"
                    onClick={onMarkAllAsRead}
                    disabled={isLoading}
                    className="text-foreground cursor-pointer "
                    >
                    Mark all as read
            </Button>

                )}
            <Button
                    variant="outline"
                    size="sm"
                    onClick={deleteAll}
                    disabled={isLoading || isDeletingAllPending}
                    className="text-foreground cursor-pointer ml-2"
                    >
                   Delete all
            </Button>

        </div>
       
  
    </div>
  )
}
