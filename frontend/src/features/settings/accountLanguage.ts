import { useSyncExternalStore } from 'react'
import { getAuthSession, useAuthSession } from '../auth/authSession'
import { translateUiText, type Language } from './languageCatalog'

let active: { userId: string; language: Language } | null = null
const guestLanguageKey = 'pawtner:display-language'
let guestLanguage: Language = 'vi'
try {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(guestLanguageKey) === 'en') guestLanguage = 'en'
} catch { /* The guest preference is optional. */ }
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener) }

export function applyAccountLanguage(userId: string, language: Language) {
  active = { userId, language }
  guestLanguage = language
  try { localStorage.setItem(guestLanguageKey, language) } catch { /* Account preference is persisted by the API. */ }
  document.documentElement.lang = language
  listeners.forEach((listener) => listener())
}

export function useAccountLanguage() {
  const user = useAuthSession()?.user
  return useSyncExternalStore(subscribe, () => !user ? guestLanguage : user.role === 'USER' && active?.userId === user.id ? active.language : 'vi')
}

function currentLanguage(): Language {
  const user = getAuthSession()?.user
  return !user ? guestLanguage : user.role === 'USER' && active?.userId === user.id ? active.language : 'vi'
}

// Use this for interface copy only; keep display names and user content as supplied.
export function uiText<T>(value: T): T {
  const user = getAuthSession()?.user
  if (typeof value !== 'string' || (user && user.role !== 'USER')) return value
  return translateUiText(currentLanguage(), value) as T
}

export function accountLocale() {
  return currentLanguage() === 'en' ? 'en-US' : 'vi-VN'
}

// Appointment records retain their original date format for parsing and API requests.
export function uiDateText(value: string) {
  if (currentLanguage() !== 'en') return value
  return value.replace(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g, (_, day: string, month: string, year: string) => `${month}/${day}/${year}`)
}

export function useAccountTranslation() {
  const language = useAccountLanguage()
  const user = useAuthSession()?.user
  return (text: string) => !user || user.role === 'USER' ? translateUiText(language, text) : text
}
