import { Bell, AlertCircle } from "lucide-react"
import { usePushNotifications } from "@/hooks/use-push-notifications"
import { NotificationsHeader } from "./NotificationsHeader"
import { NotificationItem } from "./NotificationItem"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

interface NotificationsListProps {
  filterType?: string
  showUnreadOnly?: boolean
}

export function NotificationsList({
  filterType = "all",
  showUnreadOnly = false,
}: NotificationsListProps) {
  const {
    notifications,
    unreadCount,
    isLoading,
    isError,
    refetch,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    isMarkingPending,
    isMarkingAllPending,
    isDeletingPending,
    deleteAllNotifications,
    isDeletingAllPending,
  } = usePushNotifications()



  // Filter notifications
  const filteredNotifications = notifications.filter((n) => {
    const typeMatch = filterType === "all" || n.type === filterType
    const unreadMatch = !showUnreadOnly || !n.isRead
    return typeMatch && unreadMatch
  })

  // unreadCount comes from hook

  // Loading state
  if (isLoading) {
    return (
      <Card className="w-full">
        <div className="flex flex-col items-center justify-center py-12">
          <div className="animate-spin mb-4">
            <Bell className="w-8 h-8 text-orange-600" />
          </div>
          <p className="text-foreground font-medium">Loading notifications...</p>
        </div>
      </Card>
    )
  }

  // Error state
  if (isError) {
    return (
      <Card className="w-full">
        <div className="flex flex-col items-center justify-center py-12 px-4">
          <AlertCircle className="w-12 h-12 text-red-600 mb-4" />
          <p className="text-foreground font-medium text-center">
            Failed to load notifications
          </p>
          <Button
            variant="outline"
            onClick={() => void refetch()}
            className="mt-4"
          >
            Try again
          </Button>
        </div>
      </Card>
    )
  }

  // Empty state
  if (notifications.length === 0) {
    return (
      <Card className="w-full">
        <div className="flex flex-col items-center justify-center py-12 px-4">
          <Bell className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
          <p className="text-foreground font-medium">No notifications yet</p>
          <p className="text-muted-foreground text-sm mt-1">
            You're all caught up!
          </p>
        </div>
      </Card>
    )
  }

  // Filtered empty state
  if (filteredNotifications.length === 0) {
    return (
      <Card className="w-full">
        <div className="flex flex-col items-center justify-center py-12 px-4">
          <Bell className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
          <p className="text-foreground font-medium">No notifications match your filters</p>
          <p className="text-muted-foreground text-sm mt-1">
            Try adjusting your filters
          </p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="w-full overflow-hidden">
      <NotificationsHeader
        unreadCount={unreadCount}
        totalCount={notifications.length}
        onMarkAllAsRead={() => markAllAsRead()}
        isLoading={isMarkingAllPending}
        deleteAll={() => deleteAllNotifications()}
        isDeletingAllPending={isDeletingAllPending}
      />

      <div className="divide-y divide-border max-h-[600px] overflow-y-auto">
        {filteredNotifications.map((notification) => (
          <NotificationItem
            key={notification.id}
            notification={notification}
            onMarkAsRead={(id) => markAsRead(id)}
            onDelete={(id) => deleteNotification(id)}
            isLoading={isMarkingPending || isDeletingPending}
            ticketID={notification.ticketID} 
          />
        ))}
      </div>
    </Card>
  )
}
