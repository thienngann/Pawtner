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
  emailEnabled: boolean
}
export type NotificationPage = { items: NotificationItem[]; nextCursor: string | null }

const base = '/api/notifications'
async function request<T>(path: string, options: RequestInit): Promise<T> {
  const headers = new Headers(options.headers)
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
  list: (signal: AbortSignal, cursor?: string) =>
    request<NotificationPage>(cursor ? '?' + new URLSearchParams({ cursor }) : '', { signal }),
  count: (signal: AbortSignal) =>
    request<{ unreadCount: number }>('/unread-count', { signal }),
  read: (id: string, signal: AbortSignal) =>
    request<NotificationItem>('/' + encodeURIComponent(id) + '/read', { method: 'PATCH', signal }),
  readAll: (signal: AbortSignal) =>
    request<void>('/read-all', { method: 'PATCH', signal }),
  preferences: (signal: AbortSignal) =>
    request<NotificationPreferences>('/preferences', { signal }),
  savePreferences: (preferences: NotificationPreferences, signal: AbortSignal) =>
    request<NotificationPreferences>('/preferences', { method: 'PUT', body: JSON.stringify(preferences), signal }),
  streamUrl: base + '/stream',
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

export function bookingAppointmentId(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined
  const id = (data as { appointmentId?: unknown }).appointmentId
  return typeof id === 'string' && id ? id : undefined
}

export function bookingEventType(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined
  const eventType = (data as { eventType?: unknown }).eventType
  return typeof eventType === 'string' ? eventType : undefined
}

export function notificationActor(item: Pick<NotificationItem, 'type' | 'body' | 'data'>): {
  avatarUrl?: string
  actorName?: string
  isShop: boolean
} {
  const record = item.data && typeof item.data === 'object'
    ? (item.data as { actorAvatarUrl?: unknown; actorName?: unknown; actorIsShop?: unknown; shopName?: unknown })
    : undefined
  const rawAvatar = typeof record?.actorAvatarUrl === 'string' ? record.actorAvatarUrl.trim() : ''
  const rawName = typeof record?.actorName === 'string'
    ? record.actorName.trim()
    : (typeof record?.shopName === 'string' ? record.shopName.trim() : '')
  const fallbackCommunityName = !rawName && item.type === 'COMMUNITY' && item.body.includes(' đã ')
    ? item.body.split(' đã ')[0].trim()
    : ''
  return {
    avatarUrl: rawAvatar || undefined,
    actorName: rawName || fallbackCommunityName || undefined,
    isShop: record?.actorIsShop === true,
  }
}

export function notificationTargetPath(item: Pick<NotificationItem, 'url' | 'data'>): string | null {
  const direct = notificationPath(item.url)
  if (direct) return direct
  const appointmentId = bookingAppointmentId(item.data)
  return appointmentId ? `/booking?appointment=${encodeURIComponent(appointmentId)}` : null
}
