import { useEffect, useRef } from "react"
import useSound from "use-sound"
import { usePushNotifications } from "@/hooks/use-push-notifications"
import notificationSound from "@/assets/sounds/notification_sound.wav"

type PlaySoundProps = {
  soundUrl?: string
  volume?: number
  enabled?: boolean
}


export default function PlaySound({ soundUrl = notificationSound, volume = 0.5, enabled = true }: PlaySoundProps) {
  const { notifications } = usePushNotifications({ enabled })
  const hasInitialized = useRef(false)
  const lastSeenId = useRef<number | null>(null)

  const [play] = useSound(soundUrl, { volume })

  useEffect(() => {
    if (!enabled) return
    const newest = notifications?.[0]
    if (!hasInitialized.current) {
      hasInitialized.current = true
      lastSeenId.current = newest?.id ?? null
      return
    }
    if (!newest) return
    if (newest.id !== lastSeenId.current) {
      lastSeenId.current = newest.id
      try {
        play()
      } catch (err) {
        // swallow play errors (missing file, autoplay restrictions)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications, enabled])

  return null
}
