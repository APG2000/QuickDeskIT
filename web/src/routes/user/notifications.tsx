import { Navbar } from '@/components/navbar'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { NotificationsList } from '@/components/Notifications/NotificationsList'
import { NotificationsStats } from '@/components/Notifications/NotificationsStats'
import { NotificationsFilters } from '@/components/Notifications/NotificationsFilters'
import { useState } from 'react'
import { PushNotificationService } from '@/Services/PushNotificationsService'
import { useQuery } from '@tanstack/react-query'
import useAuthStore from '@/Store/auth.store'
import { USER_ROLES } from '@/consts/userRolesConsts';
export const Route = createFileRoute('/user/notifications')({
  beforeLoad: async () => {
    const { user } = useAuthStore.getState();
    if (user!.role === USER_ROLES.ORG_ADMIN) {
      throw redirect({ to: '/admin' });
    } else if (user!.role === USER_ROLES.ORG_WORKER) {
      throw redirect({ to: '/staff' });
    } else if (user!.role !== USER_ROLES.USER) {
      throw redirect({ to: '/ForbiddenAcces' });
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  const [filterType, setFilterType] = useState('all')
  const [showUnreadOnly, setShowUnreadOnly] = useState(false)

  // Fetch notifications for stats using TanStack Query
  const { data: notifications = [], isLoading: statsLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const data = await PushNotificationService.getMyNotifications()
      return data
    },
  })

  // Calculate stats from notifications
  const unread = notifications.filter(n => !n.isRead).length
  const stats = {
    total: notifications.length,
    unread,
    read: notifications.length - unread,
  }

  return (
    <>
      <Navbar />
      <div className='flex w-full min-h-screen pt-20 pb-10 bg-background'>
        <div className='w-full max-w-5xl pt-10 mx-auto px-4 sm:px-6 lg:px-8'>
          {/* Header */}
          <div className='mb-8'>
            <h1 className='text-3xl sm:text-4xl font-bold text-foreground mb-2'>
              Your Notifications
            </h1>
            <p className='text-muted-foreground'>
              Stay updated with all your ticket notifications and updates
            </p>
          </div>

          {/* Stats */}
          {/* <NotificationsStats
            totalCount={stats.total}
            unreadCount={stats.unread}
            readCount={stats.read}
            loading={statsLoading}
          /> */}

          {/* Filters */}
          <NotificationsFilters
            selectedType={filterType}
            onTypeChange={setFilterType}
            onShowUnreadOnly={showUnreadOnly}
            onToggleUnreadOnly={() => setShowUnreadOnly(!showUnreadOnly)}
          />

          {/* List */}
          <NotificationsList
            filterType={filterType}
            showUnreadOnly={showUnreadOnly}
          />
        </div>
      </div>
    </>
  )
}
