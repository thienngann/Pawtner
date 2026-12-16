import { readPreference } from '../settings/accountPreferences'

const accountEmailKey = 'pawtner:demo-account-email'

export function readAccountEmail() {
  const { email } = readPreference('profile', { email: '' })
  return email?.trim() || sessionStorage.getItem(accountEmailKey) || ''
}

export function setAccountEmail(email?: string) {
  if (email) sessionStorage.setItem(accountEmailKey, email)
  else sessionStorage.removeItem(accountEmailKey)
}
