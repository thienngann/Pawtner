import { createContext, useContext } from 'react'
import type { NotificationItem, NotificationPreferences } from './notificationApi'

export type InboxItem = {
  id: string
  message: string
  body?: string
  time: string
  unread: boolean
  to?: string
  avatarUrl?: string
  actorName?: string
  isShop?: boolean
}

export const NotificationContext = createContext<{
  items: InboxItem[]
  unreadCount: number
  shopReviewQueueVersion: number
  loading: boolean
  error: string
  inboxUnavailable: string
  retry: () => void
  hasMore: boolean
  loadMore: () => void
  markRead: (id: string) => void
  markAllRead: () => void
  preferences: NotificationPreferences | null
  savingPreferences: boolean
  preferenceError: string
  retryPreferences: () => void
  savePreferences: (changes: Partial<NotificationPreferences>) => Promise<boolean>
  toasts: NotificationItem[]
  dismissToast: (id: string) => void
} | null>(null)

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) throw new Error('NotificationProvider is missing')
  return context
}
