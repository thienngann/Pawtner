import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SyntheticEvent } from 'react'
import { recordPostViewApi } from './feedData'
import { playbackDelta, watchThreshold, type PlaybackMark } from './playbackTiming'
import type { WatchSample } from './useVideoFeed'

export function releaseVideoOnDetach(video: HTMLVideoElement | null) {
  if (!video) return
  return () => {
    video.pause()
    // React can replay ref setup while the node is still mounted.
    queueMicrotask(() => {
      if (video.isConnected) return
      video.removeAttribute('src')
      video.load()
    })
  }
}

export function useFeedPlayback(videoKey: string | undefined, playing: boolean, onQualified?: (sample: WatchSample) => void, watchKey = videoKey) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const bindVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video
    const release = releaseVideoOnDetach(video)
    return () => {
      videoRef.current = null
      release?.()
    }
  }, [])
  const recordedViewKeyRef = useRef<string | undefined>(undefined)
  const callback = useRef(onQualified)
  useLayoutEffect(() => { callback.current = onQualified }, [onQualified])
  const measured = onQualified !== undefined
  const watch = useRef({ total: 0, submitted: false })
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
    if (playing && !document.hidden) void video.play().catch(() => {})
  }, [playing])

  const [previousVideoKey, setPreviousVideoKey] = useState(videoKey)
  if (previousVideoKey !== videoKey) {
    setPreviousVideoKey(videoKey)
    setBuffering(false)
    setNetworkError(false)
  }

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

  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) return

    function sync() {
      if (playing && !document.hidden) void video!.play().catch(() => {})
      else video!.pause()
    }
    const pause = () => video.pause()
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', pause)
    window.addEventListener('pageshow', sync)

    return () => {
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('pageshow', sync)
      pause()
    }
  }, [videoKey, playing])

  useEffect(() => {
    if (measured || !playing || !videoKey || recordedViewKeyRef.current === videoKey) return
    const timer = window.setTimeout(() => {
      recordedViewKeyRef.current = videoKey
      void recordPostViewApi(videoKey)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [videoKey, playing, measured])

  useLayoutEffect(() => {
    watch.current = { total: 0, submitted: false }
  }, [watchKey])

  useLayoutEffect(() => {
    const video = videoRef.current
    if (!measured || !videoKey || !playing || !video) return
    const media = video
    const state = watch.current
    let previous: PlaybackMark | undefined
    let frame: number | undefined
    let progressing = !media.paused && media.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA

    function reset() { previous = undefined }
    function stop() { progressing = false; reset() }
    function start() { progressing = true; reset() }
    function seeked() {
      progressing = !media.paused && media.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA
      reset()
    }
    function sample(wallMs: number, mediaSeconds: number, ended = false) {
      if (document.hidden || !progressing || media.seeking || (!ended && media.paused)
          || (!ended && media.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) || state.submitted) {
        reset()
        return
      }
      const next = { wallMs, mediaMs: mediaSeconds * 1000 }
      if (previous) state.total += playbackDelta(previous, next, media.playbackRate)
      previous = next
      const durationMs = Number.isFinite(media.duration) && media.duration > 0 ? Math.ceil(media.duration * 1000) : undefined
      const playedMs = Math.floor(state.total)
      if (playedMs >= watchThreshold(durationMs)) {
        state.submitted = true
        callback.current?.({ playedMs, durationMs })
      }
    }
    const onTime = () => sample(performance.now(), media.currentTime)
    const onEnded = () => sample(performance.now(), media.currentTime, true)
    function onFrame(now: number, metadata: VideoFrameCallbackMetadata) {
      sample(now, metadata.mediaTime)
      if (!state.submitted) frame = media.requestVideoFrameCallback(onFrame)
    }
    const stopping = ['waiting', 'stalled', 'pause', 'seeking', 'emptied', 'error']
    stopping.forEach((event) => media.addEventListener(event, stop))
    media.addEventListener('playing', start)
    media.addEventListener('seeked', seeked)
    media.addEventListener('ratechange', reset)
    media.addEventListener('ended', onEnded)
    document.addEventListener('visibilitychange', reset)
    if (typeof media.requestVideoFrameCallback === 'function') frame = media.requestVideoFrameCallback(onFrame)
    else media.addEventListener('timeupdate', onTime)
    return () => {
      if (frame !== undefined) media.cancelVideoFrameCallback(frame)
      stopping.forEach((event) => media.removeEventListener(event, stop))
      media.removeEventListener('playing', start)
      media.removeEventListener('seeked', seeked)
      media.removeEventListener('ratechange', reset)
      media.removeEventListener('ended', onEnded)
      media.removeEventListener('timeupdate', onTime)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [videoKey, playing, measured, watchKey])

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
      ref: bindVideo,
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
