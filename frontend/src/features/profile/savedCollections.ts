import { useEffect, useState, useSyncExternalStore } from 'react'
import { getAuthSession, useAuthSession } from '../auth/authSession'
import { getDevSocialUser } from './socialApi'

type Collection = 'posts' | 'places'
const revisions = { posts: 0, places: 0 }
const listeners = new Set<() => void>()
const channel = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('pawtner-saved-collections')
  : undefined

function refresh(collection: Collection) {
  revisions[collection]++
  listeners.forEach(listener => listener())
}

channel?.addEventListener('message', ({ data }) => {
  if (data === 'posts' || data === 'places') refresh(data)
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function savedCollectionChanged(collection: Collection) {
  refresh(collection)
  channel?.postMessage(collection)
}

export function savedRequestHeaders(): Record<string, string> {
  const devUser = getAuthSession() ? undefined : getDevSocialUser()
  return devUser ? { 'X-Dev-User-Id': devUser } : {}
}

export function useSavedCollection<T>(
  collection: Collection,
  load: (owner: string | undefined, signal: AbortSignal) => Promise<T[]>,
  owner?: string,
) {
  const account = useAuthSession()?.user.id ?? getDevSocialUser()
  const revision = useSyncExternalStore(subscribe, () => revisions[collection])
  const [result, setResult] = useState<{
    account: string; owner?: string; revision: number; items?: T[]; error?: string
  }>()

  useEffect(() => {
    if (!account) return
    let controller: AbortController
    function reload() {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      load(owner, signal).then(items => {
        if (!signal.aborted && account) setResult({ account, owner, revision, items })
      }).catch((error: unknown) => {
        if (!signal.aborted && account) {
          setResult({ account, owner, revision, error: error instanceof Error ? error.message : 'Không thể tải danh sách đã lưu.' })
        }
      })
    }
    reload()
    window.addEventListener('focus', reload)
    return () => {
      controller.abort()
      window.removeEventListener('focus', reload)
    }
  }, [account, collection, load, owner, revision])

  const current = result?.account === account && result?.owner === owner ? result : undefined
  return {
    items: current?.items,
    loading: Boolean(account && current?.revision !== revision),
    error: current?.revision === revision ? current.error : undefined,
  }
}
