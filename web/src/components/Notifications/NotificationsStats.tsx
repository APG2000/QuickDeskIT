import { Bell, CheckCircle2, AlertCircle, Inbox } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface NotificationsStatsProps {
  totalCount: number
  unreadCount: number
  readCount: number
  loading?: boolean
}

export function NotificationsStats({
  totalCount,
  unreadCount,
  readCount,
  loading = false,
}: NotificationsStatsProps) {
  const stats = [
    {
      title: "Total",
      value: totalCount,
      icon: Inbox,
      color: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
      className: "border-blue-200 dark:border-blue-800",
    },
    {
      title: "Unread",
      value: unreadCount,
      icon: Bell,
      color: "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400",
      className: "border-orange-200 dark:border-orange-800",
    },
    {
      title: "Read",
      value: readCount,
      icon: CheckCircle2,
      color: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
      className: "border-green-200 dark:border-green-800",
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
      {stats.map((stat) => {
        const Icon = stat.icon
        return (
          <Card key={stat.title} className={`border ${stat.className}`}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <div className={`p-2 rounded-lg ${stat.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {loading ? "..." : stat.value}
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
