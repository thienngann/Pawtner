import type { NotificationPreferences } from '../notifications/notificationApi'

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
    const stored = localStorage.getItem(`pawtner:settings:${key}`)
    return stored === null ? fallback : JSON.parse(stored) as T
  } catch {
    return fallback
  }
}
