export const settingsPath = '/profile/settings'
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
