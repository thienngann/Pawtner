import { useEffect, useRef, useState } from 'react'
import type { SyntheticEvent } from 'react'

export function useFeedPlayback(videoKey: string | undefined, playing: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [clock, setClock] = useState({ videoKey, elapsed: 0, duration: 0 })
  const elapsed = clock.videoKey === videoKey ? clock.elapsed : 0
  const duration = clock.videoKey === videoKey ? clock.duration : 0

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (playing) void video.play().catch(() => {})
    else video.pause()

    return () => video.pause()
  }, [videoKey, playing])

  function updateClock(event: SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget
    setClock({
      videoKey,
      elapsed: video.currentTime,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
    })
  }

  function seek(ratio: number) {
    const video = videoRef.current
    if (video && duration > 0) video.currentTime = ratio * duration
  }

  return {
    elapsed,
    duration,
    progress: duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0,
    seek,
    videoProps: {
      ref: videoRef,
      muted: true,
      playsInline: true,
      loop: true,
      onLoadedMetadata: (event: SyntheticEvent<HTMLVideoElement>) => {
        if (elapsed > 0) event.currentTarget.currentTime = elapsed
        updateClock(event)
      },
      onTimeUpdate: updateClock,
    },
  }
}
