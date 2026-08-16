import { Separator } from '../ui/separator'
import { EditProfileForm } from '../Forms/EditProfileForm'
import useAuthStore from '@/Store/auth.store'
import { useEffect, useState } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { updateProfilePicture, get_profile_picture } from '@/Services/UserServices'
import { toast } from "sonner"
import ProfilePic from '../ProfilePic'
export default function UserProfile() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const {
    data: profilePicUrl,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["profilepic", user?.userId],
    queryFn: () => get_profile_picture(user!.userId),
    enabled: !!user?.userId,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })

  const updateProfileMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user?.userId || !file) {
        throw new Error('Usuário ou arquivo não definido')
      }
      return updateProfilePicture(user.userId, file)
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["profilepic", user?.userId],
      })

      toast.success('Profile picture updated successfully!', {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })
    },

    onError: () => {
      toast.error('Error updating profile picture. Please try again.', {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })

      // rollback preview se falhar
      setPreviewUrl(null)
    },
  })

  function handleProfilePicUpdate(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    // preview imediato
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)

    updateProfileMutation.mutate(file)
  }

  //cleanup preview
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  //  prioridade: preview > backend
  const imageSrc = previewUrl || profilePicUrl || null

  return (
    <div>

      <div className="mt-6 p-6 bg-card min-h-screen">
        <div className='flex md:flex-row items-start md:justify-between flex-col'>
          <div className='flex flex-col items-center justify-center gap-4 w-full'>
            {isLoading ? (
              <div className='bg-foreground relative rounded-2xl w-65 h-65 flex items-center justify-center border border-border animate-pulse' />
            ) : (
              !isError && (
                <ProfilePic
                  imageSrc={imageSrc}
                  isError={isError}
                  updateProfileMutation={updateProfileMutation}
                  handleProfilePicUpdate={handleProfilePicUpdate}
                />
              )
            )}
            

            <div className='flex flex-col items-center mt-4 gap-1'>
              <h1 className='font-bold md:text-2xl text-center'>
                {user?.firstName} {user?.lastName}
              </h1>
              <span className='font-light md:text-xl text-center'>
                {user?.email}
              </span>
            </div>

          </div>
        </div>

        <Separator className="my-7 bg-gray-200 dark:bg-muted" />

        <EditProfileForm user_id={user?.userId} />

        <Separator className="my-4 bg-gray-200 dark:bg-muted" />
      </div>
    </div>
  )
}