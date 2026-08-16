declare module "use-sound" {
  import { Dispatch, SetStateAction } from "react"

  type PlayOptions = {
    volume?: number
    playbackRate?: number
    interrupt?: boolean
  }

  type UseSoundOptions = {
    volume?: number
    playbackRate?: number
  }

  type SoundController = [
    (options?: PlayOptions) => void,
    {
      sound: HTMLAudioElement | null
      stop: () => void
      pause: () => void
      isPlaying: boolean
      duration: number | null
      setSound: Dispatch<SetStateAction<HTMLAudioElement | null>>
    },
  ]

  export default function useSound(src: string, options?: UseSoundOptions): SoundController
}
