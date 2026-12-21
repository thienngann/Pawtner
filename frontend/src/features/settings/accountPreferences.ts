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
  offers: 'offersEnabled',
  browser: 'pushEnabled',
  email: 'emailEnabled',
} as const satisfies Record<string, keyof NotificationPreferences>

export const settingsPath = '/profile/settings'
export const shopSettingsPath = '/shop/profile/settings'
export const shopNotificationKey = 'shop-notifications'
export const shopNotificationDefaults = { enabled: true, appointments: true, changes: true, messages: true, reviews: true, email: true, news: false }
export const blockedAccountsKey = 'pawtner:blocked-accounts'

export function readBlockedAccounts() {
  return (localStorage.getItem(blockedAccountsKey) ?? '').split(',').filter(Boolean)
}

export function setAccountBlocked(id: string, blocked: boolean) {
  const accounts = new Set(readBlockedAccounts())
  if (blocked) accounts.add(id)
  else accounts.delete(id)
  const next = [...accounts]
  localStorage.setItem(blockedAccountsKey, next.join(','))
  return next
}

export function readPreference<T>(key: string, fallback: T): T {
  try {
    const scoped = key === 'shop-owner' ? shopOwnerPreferenceKey() : `pawtner:settings:${key}`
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
