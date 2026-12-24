import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'

export type HeartBurst = {
  id: number
  x: number
  y: number
  tilt: number
}

const TILTS = [-16, -8, 0, 8, 16]

export function useDoubleTapLike({
  onSingleTap,
  onDoubleTapLike,
}: {
  onSingleTap: () => void
  onDoubleTapLike: () => void
}) {
  const [hearts, setHearts] = useState<HeartBurst[]>([])
  const tapTimerRef = useRef<number | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 })
  const nextIdRef = useRef(1)

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current)
      }
    }
  }, [])

  const spawnHeart = useCallback((x: number, y: number) => {
    const id = nextIdRef.current++
    const tilt = TILTS[id % TILTS.length]
    setHearts((prev) => [...prev, { id, x, y, tilt }])
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((item) => item.id !== id))
    }, 780)
  }, [])

  const handleVideoTap = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const rect = event.currentTarget.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const now = Date.now()
      const prev = lastTapRef.current

      if (now - prev.time < 280 && Math.hypot(x - prev.x, y - prev.y) < 80) {
        if (tapTimerRef.current !== null) {
          window.clearTimeout(tapTimerRef.current)
          tapTimerRef.current = null
        }
        lastTapRef.current = { time: 0, x: 0, y: 0 }
        spawnHeart(x, y)
        onDoubleTapLike()
        return
      }

      lastTapRef.current = { time: now, x, y }
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current)
      }
      tapTimerRef.current = window.setTimeout(() => {
        tapTimerRef.current = null
        onSingleTap()
      }, 240)
    },
    [onDoubleTapLike, onSingleTap, spawnHeart],
  )

  return { hearts, handleVideoTap }
}
