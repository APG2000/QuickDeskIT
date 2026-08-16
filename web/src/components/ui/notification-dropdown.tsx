"use client"

// no direct react-query imports here; using central hook
import { useEffect, useRef, useState } from "react"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { BellRingIcon } from "@/components/ui-animated/BellRingIcon"
import { useNavigate } from "@tanstack/react-router"
import { Button } from "./button"
import { usePushNotifications } from "@/hooks/use-push-notifications"

export function NotificationDropdown() {
  const navigate = useNavigate()
  const hasInitializedRef = useRef(false)
  const lastNotificationIdRef = useRef<number | null>(null)
  const [notificationTrigger, setNotificationTrigger] = useState(0)
  const {
    notifications,
    unreadCount,
    isLoading,
    markAllAsRead,
    isMarkingAllPending,
  } = usePushNotifications()

  const visibleNotifications = (notifications ?? []).slice(0, 5)

  useEffect(() => {
    const newest = notifications?.[0]

    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true
      lastNotificationIdRef.current = newest?.id ?? null
      return
    }

    if (!newest || newest.id === lastNotificationIdRef.current) return

    lastNotificationIdRef.current = newest.id
    setNotificationTrigger((value) => value + 1)
  }, [notifications])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="relative inline-flex items-center justify-center rounded-full hover:bg-orange-600 focus:outline-none transition-colors p-2 cursor-pointer">
          <BellRingIcon isAnimated={unreadCount > 0} notificationTrigger={notificationTrigger} />

          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-bold leading-none text-white bg-red-600 rounded-full">
              {unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-80 bg-background border border-border shadow-xl rounded-lg overflow-hidden"
      >
        <DropdownMenuLabel className="text-base font-semibold px-4 py-3 text-foreground border-border flex items-center justify-between">
          <div>
            Notifications
            {unreadCount > 0 && (
              <span className="ml-2 inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold text-foreground bg-orange-600 rounded-full">
                {unreadCount} new
              </span>
            )}
          </div>
        </DropdownMenuLabel>

        <div className="max-h-96 overflow-y-auto gap-2 flex flex-col">
          {isLoading ? (
            <div className="px-4 py-6 text-sm text-muted-foreground">
              Loading notifications...
            </div>
          ) : visibleNotifications.length > 0 ? (
            visibleNotifications.map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                className="flex flex-col px-4 py-3 cursor-pointer transition-colors border-b border-b-border last:border-b-0"
                onClick={() =>
                  navigate({
                    to: "/user/notifications",
                  })
                }
              >
                <div className="flex items-start justify-between gap-5 w-full">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      {!notification.isRead && (
                        <span className="w-2 h-2 bg-orange-600 rounded-full shrink-0" />
                      )}
                      <span className="font-medium text-sm text-foreground line-clamp-1">
                        {notification.title}
                      </span>
                    </div>

                    {notification.message && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {notification.message}
                      </p>
                    )}

                    <span className="text-xs text-muted-foreground mt-1.5 block">
                      {new Date(notification.createdAt).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              </DropdownMenuItem>
            ))
          ) : (
            <div className="px-4 py-8 text-center text-muted-foreground text-sm">
              No notifications yet
            </div>
          )}
        </div>

        <div className="border-t border-border mt-2 gap-2 flex flex-col px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            onClick={() => markAllAsRead()}
            disabled={isMarkingAllPending || unreadCount === 0}
            className="w-full cursor-pointer rounded-2xl border-b border-border text-sm text-foreground hover:text-foreground "
          >
            Mark all as read
          </Button>
          <Button
            type="button"
            onClick={() =>
              navigate({
                to: "/user/notifications",
              })
            }
            className="w-full dark:bg-orange-600 dark:text-foreground rounded-2xl cursor-pointer px-4 py-2.5 text-sm text-white font-medium transition-colors"
          >
            View all notifications
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
