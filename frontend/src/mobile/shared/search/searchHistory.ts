import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

const storageKey = 'pawtner:search:recent'
const initialRecent = ['Vitamin Mèo', 'Mèo tây chân ngắn']

export function readRecentSearches(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    return Array.isArray(stored) ? stored.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).slice(0, 12) : initialRecent
  } catch {
    return initialRecent
  }
}

export function saveRecentSearches(recent: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(recent))
  } catch {
    // Search still works when browser storage is unavailable.
  }
}

export function rememberSearch(query: string) {
  const recent = [query, ...readRecentSearches().filter((item) => normalizeSearch(item) !== normalizeSearch(query))].slice(0, 12)
  saveRecentSearches(recent)
  return recent
}
