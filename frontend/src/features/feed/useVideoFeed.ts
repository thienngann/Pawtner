import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { getAuthSession, refreshAuthSession, subscribeAuthSession, useAuthSession } from '../auth/authSession'
import { mapApiPost, type DesktopFeedItem } from './feedData'

type Item = { post: Record<string, unknown>; videoKey: string; ordinal: number }
type Page = {
  sessionId: string
  expiresAt: string
  items: Item[]
  nextCursor: string | null
  replayCursor: string | null
  status: 'MORE' | 'NEW_EXHAUSTED' | 'EMPTY' | 'END'
}
type Entry = Omit<Item, 'post'> & { post: DesktopFeedItem }
export type WatchSample = { playedMs: number; durationMs?: number }
type Attempt = { sample: WatchSample; attempts: number; nextAt: number }

class FeedError extends Error {
  readonly status: number
  readonly code?: string

  constructor(status: number, code?: string) {
    super('Video Feed request failed')
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, signal: AbortSignal | undefined, method = 'GET', body?: object): Promise<T> {
  const timeout = AbortSignal.timeout(15_000)
  const response = await fetch('/api/video-feed' + path, {
    method, signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    keepalive: method === 'PUT',
    cache: 'no-store', credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    const error: { code?: string } | null = await response.json().catch(() => null)
    throw new FeedError(response.status, error?.code)
  }
  return response.json()
}

function createCache(account: string, visit: symbol, scope: AbortController) {
  return {
    account, visit, scope, enabled: undefined as boolean | undefined, page: null as Page | null,
    entries: [] as Entry[], activeId: '', freshAvailable: false, expired: false,
    pending: new Map<number, Attempt>(), submitted: new Set<number>(),
  }
}

let cache: ReturnType<typeof createCache> | undefined
const watchWrites = new Map<string, Set<Promise<unknown>>>()
const listeners = new Set<() => void>()
let revision = 0

function notify() {
  revision++
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function clearVideoFeedCache(account: string | undefined) {
  if (cache && cache.account !== account) {
    cache = undefined
    notify()
  }
}

subscribeAuthSession(() => clearVideoFeedCache(getAuthSession()?.user.id))

function commit(target: NonNullable<typeof cache>, page: Page, append: boolean) {
  const entries = append ? [...target.entries] : []
  const ids = new Set(entries.map((item) => item.post.id))
  const keys = new Set(entries.map((item) => item.videoKey))
  for (const item of page.items) {
    const post = mapApiPost(item.post, entries.length)
    if (ids.has(post.id) || keys.has(item.videoKey)) continue
    entries.push({ ...item, post })
    ids.add(post.id)
    keys.add(item.videoKey)
  }
  target.entries = entries
  if (!append || !ids.has(target.activeId)) target.activeId = entries[0]?.post.id ?? ''
  target.page = page
  target.expired = false
}

export function useVideoFeed(suspendPreload: boolean) {
  const account = useAuthSession()?.user.id
  const [visit] = useState(() => Symbol())
  useSyncExternalStore(subscribe, () => revision)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [validation, setValidation] = useState({ epoch: 0, key: '' })
  const [validationFailure, setValidationFailure] = useState<{ key: string; epoch: number }>()
  const [visible, setVisible] = useState(() => !document.hidden)
  const [pendingPage, setPendingPage] = useState<string | null>(null)
  const [watchVersion, wakeWatch] = useState(0)
  const [warm, setWarm] = useState({ key: '', src: '' })
  const target = cache?.account === account && cache?.visit === visit ? cache : undefined
  const mount = target?.scope
  const [previousAccount, setPreviousAccount] = useState(account)
  if (previousAccount !== account) {
    setPreviousAccount(account)
    setLoadError('')
    setPendingPage(null)
    setLoading(false)
    setValidation(current => ({ epoch: current.epoch + 1, key: '' }))
    setValidationFailure(undefined)
  }

  useEffect(() => {
    clearVideoFeedCache(account)
    if (!account) return
    const scope = new AbortController()
    if (cache?.visit !== visit || cache.account !== account) cache = createCache(account, visit, scope)
    else cache.scope = scope
    notify()
    return () => scope.abort()
  }, [account, visit])

  function valid(expected: NonNullable<typeof cache>, signal: AbortSignal) {
    return !signal.aborted && cache === expected
  }

  const handleError = useCallback((error: unknown, current: NonNullable<typeof cache>, sessionId?: string) => {
    if (error instanceof FeedError && error.code === 'VIDEO_FEED_DISABLED') {
      current.enabled = false
      current.page = null
      current.entries = []
      current.pending.clear()
      current.submitted.clear()
      notify()
      return true
    }
    if (error instanceof FeedError && error.status === 401) {
      cache = createCache(current.account, current.visit, current.scope)
      setLoading(false)
      setPendingPage(null)
      setLoadError('Phiên đăng nhập đã thay đổi. Hãy thử lại.')
      notify()
      void refreshAuthSession()
      return true
    }
    if (error instanceof FeedError && (error.status === 410
        || (error.status === 404 && current.page && current.page.sessionId === sessionId
          && Date.parse(current.page.expiresAt) <= Date.now()))) {
      current.expired = true
      current.pending.clear()
      notify()
      return true
    }
    return false
  }, [])

  useEffect(() => {
    if (!target || !mount || mount.signal.aborted || target.enabled !== undefined || loadError) return
    const config = new AbortController()
    mount.signal.addEventListener('abort', () => config.abort(), { once: true })
    void request<{ enabled: boolean }>('/config', config.signal).then(({ enabled }) => {
      if (!valid(target, config.signal)) return
      target.enabled = enabled
      notify()
    }).catch((error: unknown) => {
      if (valid(target, config.signal) && !handleError(error, target)) setLoadError('Không thể tải video.')
    })
    return () => config.abort()
  }, [target, target?.enabled, mount, loadError, handleError])

  const page = target?.page
  const entries = target?.enabled ? target.entries : []
  const index = Math.max(0, entries.findIndex(({ post }) => post.id === target?.activeId))
  const remaining = entries.length - index - 1
  const nextPageCursor = page?.nextCursor ?? page?.replayCursor
  const active = entries[index]
  const sessionId = page?.sessionId
  const namespace = sessionId ? '/sessions/' + sessionId + '/items' : ''
  const validationKey = active && sessionId ? sessionId + ':' + active.ordinal : ''
  const activeOrdinal = active?.ordinal
  const activePostId = active?.post.id
  const validationError = validationFailure?.key === validationKey && validationFailure?.epoch === validation.epoch
  const next = entries[index + 1]
  const nextOrdinal = next?.ordinal
  const nextVideoSrc = next?.post.videoSrc
  const warmKey = next && sessionId ? sessionId + ':' + next.ordinal + ':' + validation.epoch : ''
  const canPlay = visible && !target?.expired && Boolean(validationKey) && validation.key === validationKey

  useEffect(() => {
    if (!target || nextOrdinal === undefined || !nextVideoSrc || !canPlay || suspendPreload || target.expired || !navigator.onLine) return
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? '')
        || window.matchMedia('(prefers-reduced-data: reduce)').matches) return
    let source: URL
    try {
      source = new URL(nextVideoSrc, window.location.href)
    } catch {
      return
    }
    if (source.origin !== location.origin || !/^\/(src\/)?assets\/.+\.(webm|mp4)$/.test(source.pathname)) return
    const scope = new AbortController()
    const timer = window.setTimeout(() => {
      void request<Item>(namespace + '/' + nextOrdinal, scope.signal).then((item) => {
        if (valid(target, scope.signal) && mapApiPost(item.post, 0).videoSrc === nextVideoSrc) {
          setWarm({ key: warmKey, src: nextVideoSrc })
        }
      }).catch(() => {})
    }, 600)
    return () => {
      scope.abort()
      window.clearTimeout(timer)
    }
  }, [target, namespace, canPlay, suspendPreload, target?.expired, warmKey, nextOrdinal, nextVideoSrc])

  function select(postId: string) {
    if (!target || target.activeId === postId || !target.entries.some(({ post }) => post.id === postId)) return
    target.activeId = postId
    setValidation(({ epoch }) => ({ epoch: epoch + 1, key: '' }))
    notify()
  }

  const load = useCallback((cursor: string | null, restart = false) => {
    if (!target || !mount || mount.signal.aborted || target.enabled !== true || target.expired && !restart) return
    const key = cursor ?? 'open'
    if (pageRequests.has(target)) return
    const token = Symbol()
    pageRequests.set(target, token)
    setPendingPage(key)
    setLoading(true)
    setLoadError('')
    const signal = mount.signal
    function release() {
      if (pageRequests.get(target!) === token) pageRequests.delete(target!)
    }
    signal.addEventListener('abort', release, { once: true })
    const operation = cursor
      ? request<Page>(namespace + '?' + new URLSearchParams({ cursor }), signal)
      : Promise.allSettled(watchWrites.get(target.account) ?? []).then(() => {
        signal.throwIfAborted()
        return request<Page>('/sessions', signal, 'POST', { limit: 10 })
      })
    void operation.then((result) => {
      if (!valid(target, signal)) return
      if (!cursor) {
        target.pending.clear()
        target.submitted.clear()
        target.freshAvailable = false
      }
      commit(target, result, Boolean(cursor))
      notify()
    }).catch((error: unknown) => {
      if (!valid(target, signal) || handleError(error, target, sessionId)) return
      setLoadError(error instanceof FeedError && error.status === 429
        ? 'Bạn đang tải video quá nhanh. Hãy thử lại sau.' : 'Không thể tải video.')
    }).finally(() => {
      signal.removeEventListener('abort', release)
      release()
      if (valid(target, signal)) setLoading(false)
    })
  }, [target, mount, namespace, sessionId, handleError])

  useEffect(() => {
    const onViewsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ postId?: string; views?: number }>).detail
      const postId = detail?.postId
      const views = detail?.views
      if (!postId || typeof views !== 'number' || !cache) return
      let changed = false
      cache.entries = cache.entries.map((entry) => {
        if (entry.post.id !== postId) return entry
        const nextViews = Math.max(entry.post.views ?? 0, views)
        if (nextViews === entry.post.views) return entry
        changed = true
        return { ...entry, post: { ...entry.post, views: nextViews } }
      })
      if (changed) notify()
    }
    window.addEventListener('pawtner:post-views-updated', onViewsUpdated)
    return () => window.removeEventListener('pawtner:post-views-updated', onViewsUpdated)
  }, [])

  useEffect(() => {
    if (!target?.enabled || loadError || loading) return
    queueMicrotask(() => {
      if (!page) load(null)
      else if (!target.expired && nextPageCursor && remaining <= (page.nextCursor ? 3 : 0)) load(nextPageCursor)
    })
  }, [target, target?.enabled, target?.expired, page, loadError, loading, nextPageCursor, remaining, load])

  const expiresAt = page?.expiresAt
  useEffect(() => {
    if (!sessionId || !expiresAt || !target) return
    const timer = window.setTimeout(() => {
      target.expired = true
      target.pending.clear()
      notify()
    }, Math.max(0, Date.parse(expiresAt) - Date.now()))
    return () => window.clearTimeout(timer)
  }, [sessionId, expiresAt, target])

  useEffect(() => {
    if (!target || !mount || mount.signal.aborted || activeOrdinal === undefined || !namespace || !visible || target.expired) return
    const controller = new AbortController()
    void request<Item>(namespace + '/' + activeOrdinal, controller.signal).then((result) => {
      if (!valid(target, controller.signal)) return
      const post = mapApiPost(result.post, index)
      target.entries = target.entries.map((entry) => entry.ordinal === activeOrdinal ? { ...entry, post } : entry)
      setValidationFailure(undefined)
      setValidation({ epoch: validation.epoch, key: validationKey })
      notify()
    }).catch((error: unknown) => {
      if (!valid(target, controller.signal) || handleError(error, target, sessionId)) return
      if (error instanceof FeedError && error.status === 404) {
        target.entries = target.entries.filter((entry) => entry.ordinal !== activeOrdinal)
        if (target.activeId === activePostId) {
          target.activeId = target.entries[Math.min(index, target.entries.length - 1)]?.post.id ?? ''
        }
        target.pending.delete(activeOrdinal)
        notify()
      } else setValidationFailure({ key: validationKey, epoch: validation.epoch })
    })
    return () => controller.abort()
  }, [target, mount, namespace, activeOrdinal, activePostId, index, sessionId, validationKey, validation.epoch, visible, target?.expired, handleError])

  useEffect(() => {
    function invalidate() {
      setValidation(({ epoch }) => ({ epoch: epoch + 1, key: '' }))
    }
    function visibility() {
      setVisible(!document.hidden)
      invalidate()
    }
    function feedChanged(event: Event) {
      if (target && (event as CustomEvent).detail?.post) {
        target.freshAvailable = true
        notify()
      }
      invalidate()
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('focus', invalidate)
    window.addEventListener('pawtner:feed-updated', feedChanged)
    window.addEventListener('pawtner:moderation-changed', invalidate)
    window.addEventListener('pawtner:video-access-changed', invalidate)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('focus', invalidate)
      window.removeEventListener('pawtner:feed-updated', feedChanged)
      window.removeEventListener('pawtner:moderation-changed', invalidate)
      window.removeEventListener('pawtner:video-access-changed', invalidate)
    }
  }, [target])

  const submitWatch = useCallback((current: NonNullable<typeof cache>, id: string, ordinal: number, job: Attempt) => {
    job.nextAt = Infinity
    const writes = watchWrites.get(current.account) ?? new Set<Promise<unknown>>()
    watchWrites.set(current.account, writes)
    const write = request<{ postId: string; viewsAtWrite: number }>(`/sessions/${id}/items/${ordinal}/watch`, undefined, 'PUT', job.sample)
    writes.add(write)
    const release = () => {
      writes.delete(write)
      if (!writes.size) watchWrites.delete(current.account)
    }
    void write.then(({ postId, viewsAtWrite }) => {
      release()
      if (cache !== current || current.page?.sessionId !== id || mount?.signal.aborted) return
      current.pending.delete(ordinal)
      current.submitted.add(ordinal)
      current.entries = current.entries.map((entry) => entry.post.id === postId
        ? { ...entry, post: { ...entry.post, views: Math.max(entry.post.views ?? 0, viewsAtWrite) } }
        : entry)
      notify()
      window.dispatchEvent(new CustomEvent('pawtner:post-views-updated', { detail: { postId, views: viewsAtWrite } }))
      wakeWatch((value) => value + 1)
    }, (error: unknown) => {
      release()
      if (cache !== current || current.page?.sessionId !== id || mount?.signal.aborted || handleError(error, current, id)) return
      if (++job.attempts >= 4 || (error instanceof FeedError && error.status < 500 && error.status !== 429)) {
        current.pending.delete(ordinal)
      } else job.nextAt = Date.now() + 1000 * 2 ** job.attempts
      wakeWatch((value) => value + 1)
    })
  }, [mount, handleError])

  useEffect(() => {
    if (!target || !sessionId || !mount || mount.signal.aborted || !target.pending.size || target.expired) return
    const [ordinal, job] = [...target.pending].sort(([, a], [, b]) => a.nextAt - b.nextAt)[0]
    if (!Number.isFinite(job.nextAt)) return
    const timer = window.setTimeout(() => submitWatch(target, sessionId, ordinal, job), Math.max(0, job.nextAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [target, mount, sessionId, watchVersion, target?.expired, active, index, submitWatch])

  function record(sample: WatchSample) {
    if (!target || !sessionId || cache !== target || target.page?.sessionId !== sessionId || !active || !canPlay || target.expired
        || target.pending.has(active.ordinal) || target.submitted.has(active.ordinal)) return
    if (target.pending.size >= 20) return
    const job = { sample, attempts: 0, nextAt: Infinity }
    target.pending.set(active.ordinal, job)
    submitWatch(target, sessionId, active.ordinal, job)
  }

  return {
    mode: target?.enabled === false ? 'legacy' : target?.enabled ? 'video' : 'checking',
    posts: entries.map(({ post }) => post),
    activeId: active?.post.id ?? '',
    watchKey: validationKey,
    sessionId,
    index,
    select,
    record,
    setPosts: (update: (posts: DesktopFeedItem[]) => DesktopFeedItem[]) => {
      if (!target || cache !== target) return
      const byId = new Map(update(target.entries.map(({ post }) => post)).map((post) => [post.id, post]))
      target.entries = target.entries.map((entry) => ({ ...entry, post: byId.get(entry.post.id) ?? entry.post }))
      notify()
    },
    canPlay,
    warmSource: canPlay && !suspendPreload && !target?.expired && warm.key === warmKey ? warm.src : '',
    status: page?.status,
    atEnd: remaining <= 0,
    loading: loading || (!page && !loadError && target?.enabled !== false),
    loadError,
    validationError,
    expired: Boolean(target?.expired),
    freshAvailable: Boolean(target?.freshAvailable),
    refresh: () => load(null, true),
    loadNext: nextPageCursor && !loadError && !target?.expired ? () => load(nextPageCursor) : undefined,
    retry: () => {
      if (validationError) setValidation(({ epoch }) => ({ epoch: epoch + 1, key: '' }))
      if (loadError && target?.enabled) load(pendingPage === 'open' ? null : pendingPage, Boolean(target.expired))
      else setLoadError('')
    },
  } as const
}

const pageRequests = new WeakMap<NonNullable<typeof cache>, symbol>()
