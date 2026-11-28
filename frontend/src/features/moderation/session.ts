const adminKey = 'pawtner:demo-admin'
const sessionEmail = 'pawtner:demo-account-email'

export function setAdmin(value: boolean) {
  if (value) sessionStorage.setItem(adminKey, 'true')
  else sessionStorage.removeItem(adminKey)
}

export function isAdmin() {
  return sessionStorage.getItem(adminKey) === 'true' && Boolean(signedInEmail())
}

export function signedInEmail() {
  return sessionStorage.getItem(sessionEmail) ?? ''
}