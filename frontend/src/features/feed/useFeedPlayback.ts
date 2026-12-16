import { useCallback, useEffect, useRef, useState } from 'react'
import type { SyntheticEvent } from 'react'
import { recordPostViewApi } from './feedData'

export function useFeedPlayback(videoKey: string | undefined, playing: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const recordedViewKeyRef = useRef<string | undefined>(undefined)
  const [clock, setClock] = useState({ videoKey, elapsed: 0, duration: 0 })
  const [buffering, setBuffering] = useState(false)
  const [networkError, setNetworkError] = useState(false)
  const [offline, setOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false))
  const elapsed = clock.videoKey === videoKey ? clock.elapsed : 0
  const duration = clock.videoKey === videoKey ? clock.duration : 0

  const retry = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    setNetworkError(false)
    setBuffering(true)
    video.load()
    if (playing) void video.play().catch(() => {})
  }, [playing])

  useEffect(() => {
    setBuffering(false)
    setNetworkError(false)
  }, [videoKey])

  useEffect(() => {
    const onOffline = () => {
      setOffline(true)
      setBuffering(true)
    }
    const onOnline = () => {
      setOffline(false)
      if (networkError) retry()
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [networkError, retry])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (playing) void video.play().catch(() => {})
    else video.pause()

    return () => video.pause()
  }, [videoKey, playing])

  useEffect(() => {
    if (!playing || !videoKey || recordedViewKeyRef.current === videoKey) return
    const timer = window.setTimeout(() => {
      recordedViewKeyRef.current = videoKey
      void recordPostViewApi(videoKey)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [videoKey, playing])

  function updateClock(event: SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget
    setBuffering(false)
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
    buffering,
    networkError,
    offline,
    retry,
    seek,
    videoProps: {
      ref: videoRef,
      muted: true,
      playsInline: true,
      loop: true,
      onLoadStart: () => setBuffering(true),
      onWaiting: () => setBuffering(true),
      onStalled: () => setBuffering(true),
      onCanPlay: () => {
        setBuffering(false)
        setNetworkError(false)
      },
      onPlaying: () => {
        setBuffering(false)
        setNetworkError(false)
      },
      onLoadedData: () => {
        setBuffering(false)
        setNetworkError(false)
      },
      onError: () => {
        setBuffering(false)
        setNetworkError(true)
      },
      onLoadedMetadata: (event: SyntheticEvent<HTMLVideoElement>) => {
        if (elapsed > 0) event.currentTarget.currentTime = elapsed
        updateClock(event)
      },
      onTimeUpdate: updateClock,
    },
  }
}
