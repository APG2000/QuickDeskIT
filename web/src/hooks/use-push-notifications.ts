import { useEffect, useRef } from "react"
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query"
import { fetchEventSource } from "@microsoft/fetch-event-source"
import { getValidAccessToken } from "@/lib/keycloak"
import { PushNotificationService } from "@/Services/PushNotificationsService"
import type { PushNotification } from "@/types/PushNotificationTypes"

const apiBase = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "")
const SSE_PATH =  `${apiBase}/notifications/stream`

export function usePushNotifications(opts?: { enabled?: boolean }) {
  const queryClient = useQueryClient()
  const esRef = useRef<AbortController | null>(null)
  const reconnectTimer = useRef<number | null>(null)

  const { data: notifications = [], isLoading, isError, refetch } = useQuery<PushNotification[]>({
    queryKey: ["notifications"],
    queryFn: () => PushNotificationService.getMyNotifications(),
    enabled: opts?.enabled ?? true,
  })

  const markAsReadMutation = useMutation({
    mutationFn: (id: number) => PushNotificationService.markAsRead(id),
    onSuccess: (updated: PushNotification) => {
      queryClient.setQueryData(["notifications"], (old: PushNotification[] = []) =>
        old.map((n) => (n.id === updated.id ? updated : n)),
      )
    },
  })

  const markAllAsReadMutation = useMutation({
    mutationFn: () => PushNotificationService.markAllAsRead(),
    onSuccess: () => {
      queryClient.setQueryData(["notifications"], (old: PushNotification[] = []) => old.map((n) => ({ ...n, isRead: true })))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => PushNotificationService.deleteNotification(id),
    onSuccess: (_, id: number) => {
      queryClient.setQueryData(["notifications"], (old: PushNotification[] = []) => old.filter((n) => n.id !== id))
    },
  })

  const deleteAllMutation = useMutation({
    mutationFn: () => PushNotificationService.deleteAllNotifications(),
    onSuccess: () => {
      queryClient.setQueryData(["notifications"], [])
    },
  })

  const unreadCount = notifications.filter((n) => !n.isRead).length

  function connectSSE() {
    // avoid multiple connections
    if (esRef.current) return

    let aborted = false
    const controller = new AbortController()
    esRef.current = controller

    const start = async () => {
      try {
        const token = await getValidAccessToken()

        await fetchEventSource(SSE_PATH, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
          onmessage: (ev: any) => {
            try {
              const payload = JSON.parse(ev.data) as PushNotification
              queryClient.setQueryData(["notifications"], (old: PushNotification[] = []) => {
                if (old.some((n) => n.id === payload.id)) return old
                return [payload, ...old].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              })
            } catch (err) {
              // ignore
            }
          },
          onopen: (_res: any) => {
            // no-op
          },
          onclose: () => {
            if (!aborted) {
              if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current)
              reconnectTimer.current = window.setTimeout(() => connectSSE(), 3000)
            }
          },
          onerror: (_err: any) => {
            // let fetchEventSource handle retries
          },
        })
      } catch (err) {
        if (!aborted) {
          if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current)
          reconnectTimer.current = window.setTimeout(() => connectSSE(), 3000)
        }
      }
    }

    void start()
  }

  function disconnectSSE() {
    if (reconnectTimer.current) {
      window.clearTimeout(reconnectTimer.current)
      reconnectTimer.current = null
    }
    if (esRef.current) {
      esRef.current.abort()
      esRef.current = null
    }
  }

  useEffect(() => {
    if (opts?.enabled ?? true) connectSSE()
    return () => disconnectSSE()
  }, [])

  return {
    notifications,
    unreadCount,
    isLoading,
    isError,
    refetch,
    markAsRead: (id: number) => markAsReadMutation.mutate(id),
    isMarkingPending: markAsReadMutation.isPending,
    markAllAsRead: () => markAllAsReadMutation.mutate(),
    isMarkingAllPending: markAllAsReadMutation.isPending,
    deleteNotification: (id: number) => deleteMutation.mutate(id),
    isDeletingPending: deleteMutation.isPending,
    deleteAllNotifications: () => deleteAllMutation.mutate(),
    isDeletingAllPending: deleteAllMutation.isPending,
    connect: connectSSE,
    disconnect: disconnectSSE,
  }
}
