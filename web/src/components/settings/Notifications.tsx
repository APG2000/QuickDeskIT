import { Card, CardContent, CardTitle } from '../ui/card'
import { Separator } from '../ui/separator'
import { Bell, Ticket, AlertCircle } from 'lucide-react'
import { Switch } from "@/components/ui/switch"
import type { UserNotificationsSettingsResponse } from "@/types/NotificationsSettingsTypes"
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import useAuthStore from '@/Store/auth.store'
import { getUserNotificationsSettings, updateUserNotificationsSettings } from '@/Services/UserNotificationsSettings'
import { toast } from 'sonner'

export default function NotificationsSettings() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: userNotificationSettings, isLoading, isError } = useQuery<UserNotificationsSettingsResponse>({
    queryKey: ["userNotificationSettings", user?.userId],
    queryFn: () => getUserNotificationsSettings(user!.userId),
    enabled: !!user
  });

  const mutation = useMutation({
    mutationFn: (update: Partial<UserNotificationsSettingsResponse>) =>
    updateUserNotificationsSettings(user!.userId, update),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userNotificationSettings", user?.userId] });
       
    },
    onError:()=>{
       toast.error("Error updating Notifications Settings.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
    }
  });

  const handleNotificationUpdate = (field: keyof UserNotificationsSettingsResponse, value: boolean) => {
    mutation.mutate({ [field]: value });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-orange-600 border-r-transparent mb-4" />
          <p className="text-foreground text-2xl">Loading ...</p>
        </div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-red-600" />
          <p className="text-foreground text-2xl font-semibold mb-2">Unable to load your notification settings</p>
          <p className="text-muted-foreground mb-4">An error occurred while fetching your notification preferences. Please try again later.</p>
        </div>
      </div>
    );
  }
  return (
    <div>
      <span className=' text-2xl'>Manage how you receive notifications and updates</span>

      <Card className="mt-6 p-6 bg-card max-w-4xl">
        <CardTitle className='flex flex-row items-center gap-1 text-lg font-semibold'>
          <Bell className='text-chart-1 dark:text-orange-500' />
          Notification Channels
        </CardTitle>
        <div className='flex flex-col gap-6 mt-4'>
          <div className='flex flex-row items-center justify-between'>
            <div className='flex flex-col items-start'>
              <span className='font-medium'>Email Notifications</span>
              <span className='text-sm font-light text-muted-foreground'>
                Receive notifications via email
              </span>
            </div>
            <Switch
              checked={userNotificationSettings?.emailNotificationsEnabled}
              onCheckedChange={(checked) => handleNotificationUpdate('emailNotificationsEnabled', checked)}
              disabled={mutation.isPending}
            />
          </div>
          <Separator className="bg-gray-200 dark:bg-muted" />
          <div className='flex flex-row items-center justify-between'>
            <div className='flex flex-col items-start'>
              <span className='font-medium'>Push Notifications</span>
              <span className='text-sm font-light text-muted-foreground'>
                Receive notifications via push notifications on your browser
              </span>
            </div>
            <Switch
              checked={userNotificationSettings?.pushNotificationsEnabled}
              onCheckedChange={(checked) => handleNotificationUpdate('pushNotificationsEnabled', checked)}
              disabled={mutation.isPending}
            />
          </div>
        </div>
      </Card>

      <Card className="mt-6 p-6 bg-card max-w-4xl">
        <CardTitle className='flex flex-row items-center gap-1 text-lg font-semibold'>
          <Bell className='text-chart-1 dark:text-orange-500' />
          Messages Notifications
        </CardTitle>
        <div className='flex flex-col gap-6 mt-4'>
          <div className='flex flex-row items-center justify-between'>
            <div className='flex flex-col items-start'>
              <span className='font-medium'>Message Updates</span>
              <span className='text-sm font-light text-muted-foreground'>
                Get notified when you have new messages
              </span>
            </div>
            <Switch
              checked={userNotificationSettings?.messageNotificationsEnabled}
              onCheckedChange={(checked) => handleNotificationUpdate('messageNotificationsEnabled', checked)}
              disabled={mutation.isPending}
            />
          </div>
        </div>
      </Card>

      <Card className="mt-6 p-6 bg-card max-w-4xl">
        <CardTitle className='flex flex-row items-center gap-1 text-lg font-semibold'>
          <Ticket className='text-chart-1 dark:text-orange-500' />
          Ticket Notifications
        </CardTitle>
        <div className='flex flex-col gap-6 mt-4'>
          <div className='flex flex-row items-center justify-between'>
            <div className='flex flex-col items-start'>
              <span className='font-medium'>Ticket Updates</span>
              <span className='text-sm font-light text-muted-foreground'>
                Get notified when your tickets are updated
              </span>
            </div>
            <Switch
              checked={userNotificationSettings?.ticketUpdatesEnabled}
              onCheckedChange={(checked) => handleNotificationUpdate('ticketUpdatesEnabled', checked)}
              disabled={mutation.isPending}
            />
          </div>
        </div>
      </Card>
    </div>
  )
}