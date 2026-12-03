import { signedInEmail } from '../moderation/session'

export type NotificationType = 'BOOKING' | 'MESSAGE' | 'COMMUNITY' | 'SYSTEM'
export type NotificationItem = {
  id: string
  type: NotificationType
  title: string
  body: string
  url: string | null
  data: unknown
  createdAt: string
  readAt: string | null
}
export type NotificationPreferences = {
  inAppEnabled: boolean
  pushEnabled: boolean
  bookingEnabled: boolean
  messageEnabled: boolean
  communityEnabled: boolean
  systemEnabled: boolean
}
export type NotificationPage = { items: NotificationItem[]; nextCursor: string | null }

const base = '/api/notifications'
const demoUsers: ReadonlyMap<string, string> = new Map([
  ['user@pawtner.demo', '00000000-0000-4000-8000-000000000101'],
  ['owner@pawtner.demo', '00000000-0000-4000-8000-000000000102'],
])

export function getDevNotificationUser() {
  return import.meta.env.DEV ? demoUsers.get(signedInEmail().trim().toLowerCase()) : undefined
}

async function request<T>(userId: string, path: string, options: RequestInit): Promise<T> {
  const headers = new Headers(options.headers)
  if (import.meta.env.DEV) headers.set('X-Dev-User-Id', userId)
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(base + path, { ...options, headers })
  if (!response.ok) {
    const error: { code?: string; message?: string; fieldErrors?: Record<string, string> } | null =
      await response.json().catch(() => null)
    throw new Error(error?.message || 'Không thể kết nối với hộp thư thông báo.')
  }
  return response.status === 204 ? undefined as T : response.json()
}

export const notificationApi = {
  list: (user: string, signal: AbortSignal, cursor?: string) =>
    request<NotificationPage>(user, cursor ? '?' + new URLSearchParams({ cursor }) : '', { signal }),
  count: (user: string, signal: AbortSignal) =>
    request<{ unreadCount: number }>(user, '/unread-count', { signal }),
  read: (user: string, id: string, signal: AbortSignal) =>
    request<NotificationItem>(user, '/' + encodeURIComponent(id) + '/read', { method: 'PATCH', signal }),
  readAll: (user: string, signal: AbortSignal) =>
    request<void>(user, '/read-all', { method: 'PATCH', signal }),
  preferences: (user: string, signal: AbortSignal) =>
    request<NotificationPreferences>(user, '/preferences', { signal }),
  savePreferences: (user: string, preferences: NotificationPreferences, signal: AbortSignal) =>
    request<NotificationPreferences>(user, '/preferences', { method: 'PUT', body: JSON.stringify(preferences), signal }),
  streamUrl: (user: string) => base + '/stream' + (import.meta.env.DEV ? '?' + new URLSearchParams({ devUserId: user }) : ''),
}

export function notificationPath(url: string | null) {
  if (!url?.startsWith('/')) return null
  try {
    const target = new URL(url, window.location.origin)
    return target.origin === window.location.origin ? target.pathname + target.search + target.hash : null
  } catch {
    return null
  }
}
