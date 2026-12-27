import type { NotificationPreferences } from '../notifications/notificationApi'
import { getAuthSession } from '../auth/authSession'

export const notificationPreferenceFields = {
  enabled: 'inAppEnabled',
  appointments: 'bookingEnabled',
  changes: 'bookingEnabled',
  messages: 'messageEnabled',
  community: 'communityEnabled',
  reviews: 'systemEnabled',
  system: 'systemEnabled',
} as const satisfies Record<string, keyof NotificationPreferences>

export const settingsPath = '/profile/settings'
export const shopSettingsPath = '/shop/profile/settings'
export const shopNotificationKey = 'shop-notifications'
export const shopNotificationDefaults = { enabled: true, appointments: true, changes: true, messages: true, reviews: true, email: true, news: false }
const accountScopedKeys = new Set(['profile', 'privacy', 'language', 'notifications', 'shop-region', shopNotificationKey])

export function preferenceKey(key: string) {
  const userId = getAuthSession()?.user.id
  return userId && accountScopedKeys.has(key) ? `pawtner:settings:${key}:${userId}` : `pawtner:settings:${key}`
}

export function blockedAccountsKey() {
  const userId = getAuthSession()?.user.id
  return userId ? `pawtner:blocked-accounts:${userId}` : 'pawtner:blocked-accounts'
}

export function readBlockedAccounts() {
  return (localStorage.getItem(blockedAccountsKey()) ?? '').split(',').filter(Boolean)
}

export function setAccountBlocked(id: string, blocked: boolean) {
  const accounts = new Set(readBlockedAccounts())
  if (blocked) accounts.add(id)
  else accounts.delete(id)
  const next = [...accounts]
  localStorage.setItem(blockedAccountsKey(), next.join(','))
  return next
}

export function readPreference<T>(key: string, fallback: T): T {
  try {
    const scoped = key === 'shop-owner' ? shopOwnerPreferenceKey() : preferenceKey(key)
    const stored = scoped ? localStorage.getItem(scoped) : null
    return stored === null ? fallback : JSON.parse(stored) as T
  } catch {
    return fallback
  }
}

export function shopOwnerPreferenceKey() {
  const user = getAuthSession()?.user
  return user?.role === 'SHOP_OWNER' ? `pawtner:settings:shop-owner:${user.id}` : undefined
}
