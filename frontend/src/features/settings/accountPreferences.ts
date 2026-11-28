export const settingsPath = '/profile/settings'
export const shopSettingsPath = '/shop/profile/settings'
export const shopNotificationKey = 'shop-notifications'
export const shopNotificationDefaults = { enabled: true, appointments: true, changes: true, messages: true, reviews: true, email: true, news: false }
export const blockedAccountsKey = 'pawtner:blocked-accounts'

export function readBlockedAccounts() {
  return (localStorage.getItem(blockedAccountsKey) ?? '').split(',').filter(Boolean)
}

export function readPreference<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(`pawtner:settings:${key}`)
    return stored === null ? fallback : JSON.parse(stored) as T
  } catch {
    return fallback
  }
}
