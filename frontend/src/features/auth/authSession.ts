import { useSyncExternalStore } from 'react'
import { authApi, AuthError, type Session } from './authApi'

const listeners = new Set<() => void>()
let session: Session | null | undefined
let generation = 0
let resetGrant: { email: string; token: string } | undefined

export function subscribeAuthSession(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function getAuthSession() {
  return session
}

export function useAuthSession() {
  return useSyncExternalStore(subscribeAuthSession, getAuthSession)
}

export function setAuthSession(next: Session | null) {
  generation++
  session = next
  listeners.forEach((listener) => listener())
}

export async function refreshAuthSession() {
  const current = generation
  try {
    const next = await authApi.session()
    if (current !== generation) return
    if (JSON.stringify(session) !== JSON.stringify(next)) setAuthSession(next)
  } catch (error) {
    if (current !== generation) return
    if (error instanceof AuthError && error.status === 401) {
      if (session !== null) setAuthSession(null)
    } else if (!session || Date.parse(session.expiresAt) <= Date.now()) {
      if (session !== null) setAuthSession(null)
    }
  }
}

export function setResetGrant(grant?: typeof resetGrant) {
  resetGrant = grant
}

export function getResetGrant() {
  return resetGrant
}
