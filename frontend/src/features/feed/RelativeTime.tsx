import { uiText } from '../settings/accountLanguage'
import { useSyncExternalStore } from 'react'
import { formatCreatedAt } from './feedData'

let currentNow = Date.now()
const listeners = new Set<() => void>()
let timerId: number | null = null

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (timerId === null && typeof window !== 'undefined') {
    timerId = window.setInterval(() => {
      currentNow = Date.now()
      listeners.forEach((cb) => cb())
    }, 15_000)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(timerId)
      timerId = null
    }
  }
}

function getSnapshot() {
  return currentNow
}

export function RelativeTime({
  value,
  fallback,
  fallbackDateTime,
  className,
}: {
  value?: string | number | null
  fallback?: string
  fallbackDateTime?: string
  className?: string
}) {
  const now = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const label = value ? formatCreatedAt(value, now) : (fallback ?? formatCreatedAt(value, now))
  const dateTime = typeof value === 'string' && value ? value : fallbackDateTime
  return (
    <time dateTime={dateTime} className={className}>
      {uiText(label)}
    </time>
  )
}
