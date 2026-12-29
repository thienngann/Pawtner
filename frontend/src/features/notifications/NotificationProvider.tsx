import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { readModeration } from '../moderation/moderation'
import { useAuthSession } from '../auth/authSession'
import { notifyAppointmentsChanged, notifyBookingNotification } from '../booking/appointmentEvents'
import { bookingAppointmentId, bookingEventType, notificationActor, notificationApi, notificationTargetPath, type NotificationItem, type NotificationPreferences } from './notificationApi'
import { NotificationContext } from './notificationContext'
import { useNotificationStream } from './useNotificationStream'

function merge(items: NotificationItem[], incoming: NotificationItem[]) {
  const indexed = new Map(items.map((item) => [item.id, item]))
  for (const item of incoming) indexed.set(item.id, item)
  return Array.from(indexed.values())
}

const uuidAppointmentCodePattern = /#?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-([0-9a-f]{12}))\b/gi

function formatAppointmentCodeText(text: string) {
  return text.replace(uuidAppointmentCodePattern, (_, _full, tail: string) => `#${tail.slice(-6).toUpperCase()}`)
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Không thể tải thông báo.'
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  useLocation()
  const user = useAuthSession()?.user
  return <NotificationSession key={user?.id} email={user?.email ?? ''} user={user?.id}>{children}</NotificationSession>
}

function NotificationSession({ email, user, children }: { email: string; user?: string; children: ReactNode }) {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [shopReviewQueueVersion, setShopReviewQueueVersion] = useState(0)
  const [cursor, setCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null)
  const inAppEnabledRef = useRef(true)
  useEffect(() => {
    inAppEnabledRef.current = preferences?.inAppEnabled ?? true
  }, [preferences])
  const [preferenceError, setPreferenceError] = useState('')
  const [savingPreferences, setSavingPreferences] = useState(false)
  const [toasts, setToasts] = useState<NotificationItem[]>([])
  const seen = useRef(new Set<string>())
  const inboxUpdates = useRef(new Map<string, NotificationItem>())
  const [, refreshNotices] = useState(0)
  const lifetime = useRef<AbortController | null>(null)
  const inboxRequest = useRef<AbortController | null>(null)
  const countRequest = useRef<AbortController | null>(null)
  const preferenceRequest = useRef<AbortController | null>(null)
  const mutations = useRef(Promise.resolve())
  const localKey = 'pawtner:moderation-notices-read:' + email
  const [localRead, setLocalRead] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(localKey) ?? '[]') as string[]
    } catch {
      return []
    }
  })
  const notices = email ? readModeration().notices.filter((item) => item.email === email) : []
  const localUnread = notices.filter((item) => item.unread && !localRead.includes(item.id))

  const refreshCount = useCallback(async () => {
    if (!user) return
    countRequest.current?.abort()
    const request = new AbortController()
    countRequest.current = request
    try {
      const result = await notificationApi.count(request.signal)
      if (!request.signal.aborted) setUnreadCount(result.unreadCount)
    } catch (cause) {
      if (!request.signal.aborted) setError(errorMessage(cause))
    }
  }, [user])

  const load = useCallback(async (next?: string) => {
    if (!user) return
    inboxRequest.current?.abort()
    const request = new AbortController()
    inboxRequest.current = request
    const updates = new Map<string, NotificationItem>()
    inboxUpdates.current = updates
    setLoading(true)
    setError('')
    try {
      const page = await notificationApi.list(request.signal, next)
      if (request.signal.aborted) return
      setItems((current) => {
        const pageItems = next ? merge(current, page.items) : page.items
        return merge([...updates.values()].reverse(), pageItems.map((item) => updates.get(item.id) ?? item))
          .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt)
            || second.createdAt.localeCompare(first.createdAt) || second.id.localeCompare(first.id))
      })
      setCursor(page.nextCursor)
    } catch (cause) {
      if (!request.signal.aborted) setError(errorMessage(cause))
    } finally {
      if (!request.signal.aborted) {
        inboxRequest.current = null
        setLoading(false)
      }
    }
  }, [user])

  const refreshPreferences = useCallback(async () => {
    if (!user) return
    preferenceRequest.current?.abort()
    const request = new AbortController()
    preferenceRequest.current = request
    setPreferenceError('')
    try {
      const result = await notificationApi.preferences(request.signal)
      if (!request.signal.aborted) setPreferences(result)
    } catch (cause) {
      if (!request.signal.aborted) setPreferenceError(errorMessage(cause))
    }
  }, [user])

  const retry = useCallback(() => {
    void load()
    void refreshCount()
  }, [load, refreshCount])

  useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    // Defer initial work so the effect's development replay can cancel it.
    queueMicrotask(() => {
      if (controller.signal.aborted) return
      retry()
      void refreshPreferences()
    })
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'pawtner:settings:moderation') {
        refreshNotices((version) => version + 1)
        const latest = readModeration().notices.filter((item) => item.email === email && item.unread)
        for (const notice of latest) {
          if (seen.current.has(notice.id)) continue
          seen.current.add(notice.id)
          if (document.visibilityState === 'visible' && inAppEnabledRef.current) {
            setToasts((current) => [...current.slice(-2), {
              id: notice.id,
              type: 'SYSTEM',
              title: 'Thông báo hệ thống',
              body: notice.message,
              url: null,
              data: null,
              createdAt: new Date().toISOString(),
              readAt: null,
            }])
          }
        }
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void refreshCount()
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisibility)
      controller.abort()
      inboxRequest.current?.abort()
      countRequest.current?.abort()
      preferenceRequest.current?.abort()
    }
  }, [email, retry, refreshCount, refreshPreferences])

  const refreshShopReviewQueue = () => setShopReviewQueueVersion((version) => version + 1)
  useNotificationStream(user, () => {
    retry()
    refreshShopReviewQueue()
    notifyAppointmentsChanged()
    if (!savingPreferences) void refreshPreferences()
  }, (item) => {
    if (seen.current.has(item.id)) return
    seen.current.add(item.id)
    if (seen.current.size > 200) {
      const oldest = seen.current.values().next()
      if (!oldest.done) seen.current.delete(oldest.value)
    }
    const formattedTitle = formatAppointmentCodeText(item.title)
    const formattedBody = formatAppointmentCodeText(item.body)
    if (document.visibilityState === 'visible' && (preferences?.inAppEnabled ?? true)) {
      setToasts((current) => [...current.slice(-2), { ...item, title: formattedTitle, body: formattedBody }])
    }
    if (item.type === 'BOOKING') {
      notifyAppointmentsChanged()
      notifyBookingNotification({
        title: formattedTitle,
        body: formattedBody,
        appointmentId: bookingAppointmentId(item.data),
        eventType: bookingEventType(item.data),
      })
    }
    if (inboxRequest.current) inboxUpdates.current.set(item.id, item)
    setItems((current) => merge([item], current))
    void refreshCount()
  }, refreshShopReviewQueue)

  function markLocal(ids: string[]) {
    setLocalRead((current) => [...new Set([...current, ...ids])])
  }

  useEffect(() => {
    try {
      localStorage.setItem(localKey, JSON.stringify(localRead))
    } catch {
      // The current tab can still mark demo notices as read.
    }
  }, [localKey, localRead])

  function changeRead(id?: string) {
    if (id && notices.some((notice) => notice.id === id)) {
      markLocal([id])
      return
    }
    if (!id) markLocal(localUnread.map((notice) => notice.id))
    const signal = lifetime.current?.signal
    if (!user || !signal) return
    mutations.current = mutations.current.then(async () => {
      if (signal.aborted) return
      try {
        if (id) {
          const updated = await notificationApi.read(id, signal)
          if (signal.aborted) return
          if (inboxRequest.current) inboxUpdates.current.set(id, updated)
          setItems((current) => current.map((item) => item.id === id ? updated : item))
          void refreshCount()
        } else {
          await notificationApi.readAll(signal)
          if (!signal.aborted) retry()
        }
      } catch (cause) {
        if (!signal.aborted) setError(errorMessage(cause))
      }
    })
  }

  async function savePreferences(changes: Partial<NotificationPreferences>) {
    const signal = lifetime.current?.signal
    if (!user || !signal || !preferences || savingPreferences) return false
    preferenceRequest.current?.abort()
    setSavingPreferences(true)
    setPreferenceError('')
    try {
      const saved = await notificationApi.savePreferences({ ...preferences, ...changes }, signal)
      if (signal.aborted) return false
      setPreferences(saved)
      if (!saved.inAppEnabled) setToasts([])
      return true
    } catch (cause) {
      if (!signal.aborted) setPreferenceError(errorMessage(cause))
      return false
    } finally {
      if (!signal.aborted) setSavingPreferences(false)
    }
  }

  return (
    <NotificationContext.Provider value={{
      items: [
        ...notices.map((item) => ({ ...item, unread: item.unread && !localRead.includes(item.id) })),
        ...items.map((item) => ({
          id: item.id,
          message: formatAppointmentCodeText(item.title),
          body: formatAppointmentCodeText(item.body),
          time: new Date(item.createdAt).toLocaleString('vi-VN'),
          unread: item.readAt === null,
          to: notificationTargetPath(item) ?? undefined,
          ...notificationActor(item),
        })),
      ],
      unreadCount: unreadCount + localUnread.length,
      shopReviewQueueVersion,
      loading,
      error,
      inboxUnavailable: !user ? 'Đăng nhập để xem thông báo.' : '',
      retry,
      hasMore: Boolean(cursor),
      loadMore: () => { if (cursor && !loading) void load(cursor) },
      markRead: changeRead,
      markAllRead: () => changeRead(),
      preferences,
      savingPreferences,
      preferenceError: preferenceError || (!user ? 'Đăng nhập để cài đặt thông báo.' : ''),
      retryPreferences: () => void refreshPreferences(),
      savePreferences,
      toasts,
      dismissToast: (id) => setToasts((current) => current.filter((item) => item.id !== id)),
    }}>
      {children}
    </NotificationContext.Provider>
  )
}
