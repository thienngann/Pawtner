import { preferenceKey } from '../settings/accountPreferences'
import { savedCollectionChanged } from '../profile/savedCollections'
import petsIcon from '../../assets/desktop-home/pets.png'
import corgiImg from '../../assets/pets/corgi.jpg'
import pugImg from '../../assets/pets/pug.jpg'
import shorthairImg from '../../assets/search/shorthair.jpg'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'
import type { MapPlace } from '../places/mapPlaces'
import { getDevSocialUser, type Visibility } from '../profile/socialApi'

export interface DesktopFeedItem {
  id: string
  authorId?: string
  shopId?: string | null
  authorUsername?: string
  author: string
  avatar: string
  media: string
  mediaAlt: string
  mediaUrls?: string[]
  placeId?: MapPlace['id']
  placeName?: string
  tags?: string[]
  caption: string
  hashtags: string
  extraHashtags?: string
  visibility?: Visibility
  likes: number
  comments: number
  shares: number
  saves: number
  views?: number
  videoSrc: string
  createdAt?: string
  liked?: boolean
  saved?: boolean
}

export interface FeedCommentItem {
  id: string
  postId: string
  authorId?: string
  authorUsername?: string
  author: string
  avatar?: string | null
  email?: string
  text: string
  parentAuthorId?: string | null
  parentAuthorUsername?: string | null
  parentAuthor?: string | null
  threadId?: string | null
  likes: number
  liked?: boolean
  createdAt?: string
}

export interface CreatePostPayload {
  author?: string
  shopId?: string | null
  caption: string
  hashtags?: string
  extraHashtags?: string | null
  placeId?: string | null
  placeName?: string | null
  tags?: string[]
  visibility?: 'public' | 'friends' | 'private'
  media?: string
  mediaAlt?: string
  mediaUrls?: string[]
  videoSrc?: string | null
}

const API_BASE_URL = ''

const ASSET_FALLBACKS: Record<string, string> = {
  '/assets/desktop-home/pets.png': petsIcon,
  '/assets/pets/corgi.jpg': corgiImg,
  '/assets/pets/pug.jpg': pugImg,
  '/assets/search/shorthair.jpg': shorthairImg,
}

export function resolveAssetUrl(url: string | null | undefined, fallback: string): string {
  if (!url || !url.trim()) return fallback
  const trimmed = url.trim()
  if (ASSET_FALLBACKS[trimmed]) return ASSET_FALLBACKS[trimmed]
  if (trimmed.startsWith('/uploads/')) return `${API_BASE_URL}${trimmed}`
  return trimmed
}

export function resolveUserEmail(explicitEmail?: string): string {
  const candidate = (explicitEmail ?? '').trim()
  if (candidate) return candidate
  try {
    const rawProfile = localStorage.getItem(preferenceKey('profile'))
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile) as { email?: unknown }
      if (typeof parsed.email === 'string' && parsed.email.trim()) {
        return parsed.email.trim()
      }
    }
  } catch {
    // Bá» qua lá»—i Ä‘á»c localStorage
  }
  const sessionEmail = sessionStorage.getItem('pawtner:demo-account-email')?.trim()
  return sessionEmail || 'vitaminmeo@pawtner.demo'
}

export async function extractVideoPosterDataUrl(file: File): Promise<string | null> {
  if (typeof document === 'undefined') return null
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const objectUrl = URL.createObjectURL(file)
    let settled = false

    const finish = (value: string | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      video.onloadeddata = null
      video.onerror = null
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(objectUrl)
      resolve(value)
    }

    const timer = window.setTimeout(() => finish(null), 5000)
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.onerror = () => finish(null)
    video.onloadeddata = () => {
      try {
        if (!video.videoWidth || !video.videoHeight) {
          finish(null)
          return
        }
        const canvas = document.createElement('canvas')
        const maxDim = 480
        const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight))
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          finish(null)
          return
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        finish(canvas.toDataURL('image/jpeg', 0.8))
      } catch {
        finish(null)
      }
    }
    video.src = objectUrl
  })
}

export const MOCK_DESKTOP_POSTS: DesktopFeedItem[] = []

export function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = Math.floor(totalSeconds % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatCreatedAt(isoOrMs?: string | number | null, nowMs = Date.now()): string {
  if (!isoOrMs) return 'Vừa xong'
  const time = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs)
  if (Number.isNaN(time)) return 'Vừa xong'
  const diffSec = Math.max(0, Math.floor((nowMs - time) / 1000))
  if (diffSec < 60) return 'Vừa xong'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} phút trước`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} giờ trước`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay} ngày trước`
  return new Date(time).toLocaleDateString('vi-VN')
}

export function postAuthorProfilePath(post: Pick<DesktopFeedItem, 'shopId' | 'author' | 'authorUsername' | 'authorId'>) {
  if (post.shopId) return `/shops/${encodeURIComponent(post.shopId)}/profile`
  const authorRef = post.authorUsername || post.authorId
  if (authorRef) return `/profile/${encodeURIComponent(authorRef)}`
  const slug = normalizeSearch(post.author.trim()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return slug === 'vitamin-meo' ? '/profile' : `/profile/${slug}`
}

export function mapApiPost(raw: Record<string, unknown>, index: number): DesktopFeedItem {
  const { visibility } = raw
  const mediaUrls = Array.isArray(raw.mediaUrls)
    ? raw.mediaUrls
        .filter((u): u is string => typeof u === 'string' && Boolean(u.trim()))
        .map((u) => resolveAssetUrl(u, ''))
        .filter(Boolean)
    : []
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `post-${index}`,
    authorId: typeof raw.authorId === 'string' && raw.authorId ? raw.authorId : undefined,
    shopId: typeof raw.shopId === 'string' && raw.shopId ? raw.shopId : null,
    authorUsername: typeof raw.authorUsername === 'string' && raw.authorUsername ? raw.authorUsername : undefined,
    author: typeof raw.author === 'string' && raw.author ? raw.author : 'Người dùng Pawtner',
    avatar: resolveAssetUrl(typeof raw.avatar === 'string' ? raw.avatar : undefined, ''),
    media: resolveAssetUrl(typeof raw.media === 'string' ? raw.media : undefined, petsIcon),
    mediaAlt: typeof raw.mediaAlt === 'string' && raw.mediaAlt ? raw.mediaAlt : '',
    mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
    placeId: typeof raw.placeId === 'string' && raw.placeId ? (raw.placeId as MapPlace['id']) : undefined,
    placeName: typeof raw.placeName === 'string' && raw.placeName ? raw.placeName : undefined,
    caption: typeof raw.caption === 'string' ? raw.caption : '',
    hashtags: typeof raw.hashtags === 'string' ? raw.hashtags : '',
    extraHashtags:
      typeof raw.extraHashtags === 'string' && raw.extraHashtags ? raw.extraHashtags : undefined,
    visibility: visibility === 'PUBLIC' || visibility === 'FRIENDS_ONLY' || visibility === 'PRIVATE'
      ? visibility : undefined,
    likes: typeof raw.likes === 'number' ? raw.likes : 0,
    comments: typeof raw.comments === 'number' ? raw.comments : 0,
    shares: typeof raw.shares === 'number' ? raw.shares : 0,
    saves: typeof raw.saves === 'number' ? raw.saves : 0,
    views: typeof raw.views === 'number' ? raw.views : 0,
    videoSrc: resolveAssetUrl(typeof raw.videoSrc === 'string' ? raw.videoSrc : undefined, ''),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string') : [],
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : undefined,
    liked: typeof raw.liked === 'boolean' ? raw.liked : false,
    saved: typeof raw.saved === 'boolean' ? raw.saved : false,
  }
}

function buildAuthHeaders(userEmail?: string): Record<string, string> {
  const headers: Record<string, string> = {}
  const resolved = resolveUserEmail(userEmail)
  if (resolved) headers['X-User-Email'] = resolved
  const devUserId = getDevSocialUser()
  if (devUserId) headers['X-Dev-User-Id'] = devUserId
  return headers
}

export async function fetchFeedPosts(page = 1, size = 20, userEmail?: string): Promise<DesktopFeedItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts?page=${page}&size=${size}`, {
      headers: buildAuthHeaders(userEmail),
    })
    if (!res.ok) {
      return MOCK_DESKTOP_POSTS
    }

    const data = (await res.json()) as unknown
    const rawItems = Array.isArray(data) ? data : (data as { items?: unknown }).items
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return MOCK_DESKTOP_POSTS
    }

    return rawItems.map((item, idx) =>
      mapApiPost(item && typeof item === 'object' ? (item as Record<string, unknown>) : {}, idx),
    )
  } catch {
    return MOCK_DESKTOP_POSTS
  }
}

async function fetchPostListApi(
  path: string,
  userEmail?: string,
  signal?: AbortSignal,
): Promise<DesktopFeedItem[] | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      headers: buildAuthHeaders(userEmail),
      signal,
    })
    if (!res.ok) return null
    const data = (await res.json()) as unknown
    if (!Array.isArray(data)) return null
    return data.map((item, idx) =>
      mapApiPost(item && typeof item === 'object' ? (item as Record<string, unknown>) : {}, idx),
    )
  } catch {
    return null
  }
}

export async function fetchPostByIdApi(
  postId: string,
  userEmail?: string,
  signal?: AbortSignal,
): Promise<DesktopFeedItem | null> {
  if (!postId.trim()) return null
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId.trim())}`, {
      headers: buildAuthHeaders(userEmail),
      signal,
    })
    if (!res.ok) return null
    const raw = (await res.json()) as unknown
    if (!raw || typeof raw !== 'object') return null
    return mapApiPost(raw as Record<string, unknown>, 0)
  } catch {
    return null
  }
}

export async function fetchUserPostsApi(
  userIdOrUsername: string,
  userEmail?: string,
  signal?: AbortSignal,
): Promise<DesktopFeedItem[] | null> {
  if (!userIdOrUsername.trim()) return null
  return fetchPostListApi(`/api/posts/user/${encodeURIComponent(userIdOrUsername.trim())}`, userEmail, signal)
}

export async function fetchShopPostsApi(
  shopId: string,
  userEmail?: string,
  signal?: AbortSignal,
): Promise<DesktopFeedItem[] | null> {
  if (!shopId.trim()) return null
  return fetchPostListApi(`/api/posts/shop/${encodeURIComponent(shopId.trim())}`, userEmail, signal)
}

export async function fetchUserLikedPostsApi(
  userIdOrUsername: string,
  userEmail?: string,
  signal?: AbortSignal,
): Promise<DesktopFeedItem[] | null> {
  if (!userIdOrUsername.trim()) return null
  return fetchPostListApi(`/api/posts/user/${encodeURIComponent(userIdOrUsername.trim())}/liked`, userEmail, signal)
}

export async function fetchSavedPosts(owner: string | undefined, signal: AbortSignal): Promise<DesktopFeedItem[]> {
  const path = owner ? `/api/posts/user/${encodeURIComponent(owner)}/saved` : '/api/posts/saved'
  const posts = await fetchPostListApi(path, undefined, signal)
  if (!posts) throw new Error('Không thể tải bài đăng đã lưu.')
  return posts
}

export async function fetchUserSavedPostsApi(
  userIdOrUsername: string,
  userEmail?: string,
  signal?: AbortSignal,
): Promise<DesktopFeedItem[] | null> {
  if (!userIdOrUsername.trim()) return null
  return fetchPostListApi(`/api/posts/user/${encodeURIComponent(userIdOrUsername.trim())}/saved`, userEmail, signal)
}

export async function uploadPostVideoApi(
  file: File,
): Promise<{ videoUrl: string; size: number } | null> {
  try {
    const buffer = await file.arrayBuffer()
    const safeHeaderName = encodeURIComponent(file.name || 'video.mp4')
    const headers: Record<string, string> = {
      ...buildAuthHeaders(),
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': safeHeaderName,
    }
    const res = await fetch(`${API_BASE_URL}/api/posts/upload`, {
      method: 'POST',
      headers,
      body: buffer,
    })
    if (!res.ok) {
      console.error('Upload video failed with status:', res.status, await res.text())
      return null
    }
    return (await res.json()) as { videoUrl: string; size: number }
  } catch (err) {
    console.error('Upload video network error:', err)
    return null
  }
}

function mapVisibility(value?: CreatePostPayload['visibility']) {
  if (value === 'public') return 'PUBLIC'
  if (value === 'friends') return 'FRIENDS_ONLY'
  if (value === 'private') return 'PRIVATE'
  return null
}

export async function createPostApi(
  payload: CreatePostPayload,
  userEmail?: string,
): Promise<DesktopFeedItem | null> {
  try {
    const headers: Record<string, string> = {
      ...buildAuthHeaders(userEmail),
      'Content-Type': 'application/json',
    }
    const hashtags = payload.hashtags
      ?? (payload.tags?.length ? payload.tags.map((tag) => `#${tag.replace(/\s+/g, '')}`).join(' ') : '')
    const body = {
      caption: payload.caption,
      mediaUrl: payload.media ?? payload.mediaUrls?.[0],
      mediaAlt: payload.mediaAlt || payload.caption || '',
      mediaUrls: payload.mediaUrls ?? [],
      videoUrl: payload.videoSrc ?? null,
      placeId: payload.placeId ?? null,
      placeName: payload.placeName ?? null,
      hashtags,
      extraHashtags: payload.extraHashtags ?? null,
      visibility: mapVisibility(payload.visibility),
      shopId: payload.shopId ?? null,
    }
    const res = await fetch(`${API_BASE_URL}/api/posts`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      console.error('Create post failed with status:', res.status, await res.text())
      return null
    }
    const raw = (await res.json()) as Record<string, unknown>
    const mapped = mapApiPost(raw, 0)
    window.dispatchEvent(new CustomEvent('pawtner:feed-updated', { detail: { post: mapped } }))
    return mapped
  } catch (err) {
    console.error('Create post network error:', err)
    return null
  }
}

export async function updatePostApi(
  postId: string,
  payload: { caption?: string; hashtags?: string; visibility?: Visibility },
  userEmail?: string,
): Promise<DesktopFeedItem | null> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-User-Email': resolveUserEmail(userEmail),
    }
    const devUserId = getDevSocialUser()
    if (devUserId) headers['X-Dev-User-Id'] = devUserId
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        caption: payload.caption,
        hashtags: payload.hashtags,
        visibility: payload.visibility,
      }),
    })
    if (!res.ok) return null
    const raw = (await res.json()) as Record<string, unknown>
    window.dispatchEvent(new Event('pawtner:feed-updated'))
    return mapApiPost(raw, 0)
  } catch {
    return null
  }
}

export async function deletePostApi(postId: string, userEmail?: string): Promise<boolean> {
  try {
    const headers: Record<string, string> = {
      'X-User-Email': resolveUserEmail(userEmail),
    }
    const devUserId = getDevSocialUser()
    if (devUserId) headers['X-Dev-User-Id'] = devUserId
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
      headers,
    })
    if (!res.ok) return false
    window.dispatchEvent(new Event('pawtner:feed-updated'))
    return true
  } catch {
    return false
  }
}

export async function togglePostLikeApi(
  postId: string,
  userEmail?: string,
): Promise<{ postId: string; liked: boolean; likes: number } | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/like`, {
      method: 'POST',
      headers: buildAuthHeaders(userEmail),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { postId: string; liked: boolean; likes: number }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pawtner:post-reactions-updated', { detail: data }))
    }
    return data
  } catch {
    return null
  }
}

export async function togglePostSaveApi(
  postId: string,
  userEmail?: string,
): Promise<{ postId: string; saved: boolean; saves: number } | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/save`, {
      method: 'POST',
      headers: buildAuthHeaders(userEmail),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { postId: string; saved: boolean; saves: number }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pawtner:post-reactions-updated', { detail: data }))
      savedCollectionChanged('posts')
    }
    return data
  } catch {
    return null
  }
}

export async function sharePostApi(
  postId: string,
  userEmail?: string,
): Promise<{ postId: string; shares: number; shareUrl: string } | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/share`, {
      method: 'POST',
      headers: buildAuthHeaders(userEmail),
    })
    if (!res.ok) return null
    return (await res.json()) as { postId: string; shares: number; shareUrl: string }
  } catch {
    return null
  }
}

export async function updatePostCommentApi(
  postId: string,
  commentId: string,
  text: string,
  userEmail?: string,
): Promise<FeedCommentItem | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildAuthHeaders(userEmail),
        },
        body: JSON.stringify({ text: text.trim() }),
      },
    )
    if (!res.ok) return null
    return (await res.json()) as FeedCommentItem
  } catch {
    return null
  }
}

export async function deletePostCommentApi(
  postId: string,
  commentId: string,
  userEmail?: string,
): Promise<boolean> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'DELETE',
        headers: buildAuthHeaders(userEmail),
      },
    )
    return res.ok
  } catch {
    return false
  }
}

export async function recordPostViewApi(
  postId: string,
  userEmail?: string,
): Promise<{ postId: string; views: number } | null> {
  if (!postId.trim()) return null
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/view`, {
      method: 'POST',
      headers: buildAuthHeaders(userEmail),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { postId: string; views: number }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pawtner:post-views-updated', { detail: data }))
    }
    return data
  } catch {
    return null
  }
}

export async function fetchPostCommentsApi(postId: string, userEmail?: string): Promise<FeedCommentItem[] | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/comments`, {
      headers: buildAuthHeaders(userEmail),
    })
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data) ? (data as FeedCommentItem[]) : null
  } catch {
    return null
  }
}

export async function addPostCommentApi(
  postId: string,
  payload: { author?: string; text: string; parentAuthorId?: string | null; parentAuthor?: string | null; threadId?: string | null },
  userEmail?: string,
): Promise<FeedCommentItem | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      headers: {
        ...buildAuthHeaders(userEmail),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null
    return (await res.json()) as FeedCommentItem
  } catch {
    return null
  }
}

export async function toggleCommentLikeApi(
  postId: string,
  commentId: string,
  userEmail?: string,
): Promise<{ commentId: string; liked: boolean; likes: number } | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}/like`, {
      method: 'POST',
      headers: buildAuthHeaders(userEmail),
    })
    if (!res.ok) return null
    return (await res.json()) as { commentId: string; liked: boolean; likes: number }
  } catch {
    return null
  }
}
