import catVideo from '../../assets/feed-videos/cat-plays.webm'
import catPoster from '../../assets/feed-videos/cat-plays.jpg'
import corgiVideo from '../../assets/feed-videos/corgi.webm'
import corgiPoster from '../../assets/feed-videos/corgi.jpg'
import clawsVideo from '../../assets/feed-videos/cat-claws.webm'
import clawsPoster from '../../assets/feed-videos/cat-claws.jpg'
import pugsVideo from '../../assets/feed-videos/pugs.webm'
import pugsPoster from '../../assets/feed-videos/pugs.jpg'
import kittenVideo from '../../assets/feed-videos/kitten.webm'
import kittenPoster from '../../assets/feed-videos/kitten.jpg'
import rainVideo from '../../assets/feed-videos/dog-rain.webm'
import rainPoster from '../../assets/feed-videos/dog-rain.jpg'
import catBodyVideo from '../../assets/feed-videos/cat-body.webm'
import catBodyPoster from '../../assets/feed-videos/cat-body.jpg'
import puppiesVideo from '../../assets/feed-videos/puppies.webm'
import puppiesPoster from '../../assets/feed-videos/puppies.jpg'
import petsIcon from '../../assets/desktop-home/pets.png'
import corgiImg from '../../assets/pets/corgi.jpg'
import pugImg from '../../assets/pets/pug.jpg'
import shorthairImg from '../../assets/search/shorthair.jpg'
import type { MapPlace } from '../places/mapPlaces'
import { getDevSocialUser } from '../profile/socialApi'

export interface DesktopFeedItem {
  id: string
  authorId?: string
  authorUsername?: string
  author: string
  avatar: string
  media: string
  mediaAlt: string
  placeId?: MapPlace['id']
  placeName?: string
  tags?: string[]
  caption: string
  hashtags: string
  extraHashtags?: string
  likes: number
  comments: number
  shares: number
  saves: number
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
  caption: string
  hashtags?: string
  extraHashtags?: string | null
  placeId?: string | null
  placeName?: string | null
  tags?: string[]
  visibility?: 'public' | 'friends' | 'private'
  media?: string
  mediaAlt?: string
  videoSrc?: string | null
}

const API_BASE_URL = ''

const ASSET_FALLBACKS: Record<string, string> = {
  '/assets/desktop-home/pets.png': petsIcon,
  '/assets/pets/corgi.jpg': corgiImg,
  '/assets/pets/pug.jpg': pugImg,
  '/assets/search/shorthair.jpg': shorthairImg,
  '/assets/feed-videos/cat-plays.jpg': catPoster,
  '/assets/feed-videos/cat-plays.webm': catVideo,
  '/assets/feed-videos/corgi.jpg': corgiPoster,
  '/assets/feed-videos/corgi.webm': corgiVideo,
  '/assets/feed-videos/cat-claws.jpg': clawsPoster,
  '/assets/feed-videos/cat-claws.webm': clawsVideo,
  '/assets/feed-videos/pugs.jpg': pugsPoster,
  '/assets/feed-videos/pugs.webm': pugsVideo,
}

function resolveAssetUrl(url: string | undefined, fallback: string): string {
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
    const rawProfile = localStorage.getItem('pawtner:settings:profile')
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile) as { email?: unknown }
      if (typeof parsed.email === 'string' && parsed.email.trim()) {
        return parsed.email.trim()
      }
    }
  } catch {
    // Bỏ qua lỗi đọc localStorage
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

export const MOCK_DESKTOP_POSTS: DesktopFeedItem[] = [
  {
    id: 'demo-post',
    authorId: '00000000-0000-4000-8000-000000000104',
    authorUsername: 'phambaotram',
    author: 'Phạm Bảo Trâm',
    avatar: petsIcon,
    media: catPoster,
    mediaAlt: 'Mèo lông đen trắng đang chơi',
    placeId: 'petcare-pawpaw',
    placeName: 'PetCare Store · Thủ Đức',
    caption: 'Chơi cùng bé mèo đen trắng hôm nay.',
    hashtags: '#Meo #Cho #xh #xuhuong',
    extraHashtags: '#MeoMienTay',
    likes: 711,
    comments: 36,
    shares: 44,
    saves: 69,
    videoSrc: catVideo,
  },
  {
    id: 'feed-2',
    authorId: '00000000-0000-4000-8000-000000000105',
    authorUsername: 'nguyenminhkhang',
    author: 'Nguyễn Minh Khang',
    avatar: corgiImg,
    media: corgiPoster,
    mediaAlt: 'Chó Pembroke Welsh Corgi',
    placeId: 'pawcare-clinic',
    placeName: 'PawCare Clinic · Thủ Đức',
    caption: 'Một khoảnh khắc của bé Corgi.',
    hashtags: '#Corgi #TiemPhong #NhatKyThuCung #Pawtner',
    extraHashtags: '#ThuYQuan1',
    likes: 1240,
    comments: 89,
    shares: 112,
    saves: 205,
    videoSrc: corgiVideo,
  },
  {
    id: 'feed-3',
    authorId: '00000000-0000-4000-8000-000000000106',
    authorUsername: 'tranngochan',
    author: 'Trần Ngọc Hân',
    avatar: shorthairImg,
    media: clawsPoster,
    mediaAlt: 'Mèo đưa chân ra chơi',
    placeId: 'milu-pet-spa',
    placeName: 'Milu Pet Spa · Bình Thạnh',
    caption: 'Bé mèo giơ chân ra chơi cùng sen.',
    hashtags: '#MeoAnhLongNgan #ChamSocMeo #MeoVatThuCung',
    extraHashtags: '#GroomingMeo',
    likes: 854,
    comments: 52,
    shares: 93,
    saves: 410,
    videoSrc: clawsVideo,
  },
  {
    id: 'feed-4',
    authorId: '00000000-0000-4000-8000-000000000107',
    authorUsername: 'dothienngan',
    author: 'Đỗ Thiên Ngân',
    avatar: pugImg,
    media: pugsPoster,
    mediaAlt: 'Những chú chó Pug',
    caption: 'Chào buổi sáng cùng hội Pug!',
    hashtags: '#CuuTroDongVat #TimChuMoi #Pug #ThuDuc',
    extraHashtags: '#NhanNuoiThuCung',
    likes: 2310,
    comments: 164,
    shares: 530,
    saves: 318,
    videoSrc: pugsVideo,
  },
  {
    id: 'feed-5',
    authorId: '00000000-0000-4000-8000-000000000108',
    authorUsername: 'lemaichi',
    author: 'Lê Mai Chi',
    avatar: kittenPoster,
    media: kittenPoster,
    mediaAlt: 'Mèo con đang chơi',
    caption: 'Bé mèo con tìm trò chơi mới.',
    hashtags: '#MeoCon #NhatKyThuCung',
    likes: 936,
    comments: 24,
    shares: 14,
    saves: 38,
    videoSrc: kittenVideo,
  },
  {
    id: 'feed-6',
    authorId: '00000000-0000-4000-8000-000000000109',
    authorUsername: 'vuminhtuan',
    author: 'Vũ Minh Tuấn',
    avatar: rainPoster,
    media: rainPoster,
    mediaAlt: 'Chó chạy chơi dưới mưa',
    caption: 'Trời mưa vẫn có chỗ cho một vòng chạy chơi.',
    hashtags: '#Cho #NgayMua',
    likes: 682,
    comments: 32,
    shares: 19,
    saves: 50,
    videoSrc: rainVideo,
  },
  {
    id: 'feed-7',
    authorId: '00000000-0000-4000-8000-000000000101',
    authorUsername: 'nguyenminhanh',
    author: 'Nguyễn Minh Anh',
    avatar: catBodyPoster,
    media: catBodyPoster,
    mediaAlt: 'Mèo thể hiện ngôn ngữ cơ thể',
    caption: 'Nhìn dáng bé mèo đoán tâm trạng thử nhé.',
    hashtags: '#Meo #ChamSocMeo',
    likes: 510,
    comments: 40,
    shares: 24,
    saves: 62,
    videoSrc: catBodyVideo,
  },
  {
    id: 'feed-8',
    authorId: '00000000-0000-4000-8000-000000000102',
    authorUsername: 'tranhoangnam',
    author: 'Trần Hoàng Nam',
    avatar: puppiesPoster,
    media: puppiesPoster,
    mediaAlt: 'Hai chú cún con chơi với nhau',
    caption: 'Đôi bạn cún con rủ nhau chơi.',
    hashtags: '#CunCon #ThuCung',
    likes: 788,
    comments: 48,
    shares: 29,
    saves: 74,
    videoSrc: puppiesVideo,
  },
]

export function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = Math.floor(totalSeconds % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatCreatedAt(isoOrMs?: string | number | null): string {
  if (!isoOrMs) return 'Vừa xong'
  const time = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs)
  if (Number.isNaN(time)) return 'Vừa xong'
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000))
  if (diffSec < 60) return 'Vừa xong'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} phút trước`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} giờ trước`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay} ngày trước`
  return new Date(time).toLocaleDateString('vi-VN')
}

export function mapApiPost(raw: Record<string, unknown>, index: number): DesktopFeedItem {
  const fallback = MOCK_DESKTOP_POSTS[index % MOCK_DESKTOP_POSTS.length]
  const isUserCreatedPost = typeof raw.id === 'string' && raw.id.startsWith('post-')
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `${fallback.id}-${index}`,
    authorId: typeof raw.authorId === 'string' && raw.authorId ? raw.authorId : undefined,
    authorUsername: typeof raw.authorUsername === 'string' && raw.authorUsername ? raw.authorUsername : undefined,
    author: typeof raw.author === 'string' && raw.author ? raw.author : fallback.author,
    avatar: resolveAssetUrl(typeof raw.avatar === 'string' ? raw.avatar : undefined, fallback.avatar),
    media: resolveAssetUrl(typeof raw.media === 'string' ? raw.media : undefined, fallback.media),
    mediaAlt: typeof raw.mediaAlt === 'string' && raw.mediaAlt ? raw.mediaAlt : fallback.mediaAlt,
    placeId: typeof raw.placeId === 'string' && raw.placeId ? (raw.placeId as MapPlace['id']) : undefined,
    placeName: typeof raw.placeName === 'string' && raw.placeName ? raw.placeName : undefined,
    caption: typeof raw.caption === 'string' ? raw.caption : (isUserCreatedPost ? '' : fallback.caption),
    hashtags: typeof raw.hashtags === 'string' ? raw.hashtags : (isUserCreatedPost ? '' : fallback.hashtags),
    extraHashtags:
      typeof raw.extraHashtags === 'string' && raw.extraHashtags ? raw.extraHashtags : undefined,
    likes: typeof raw.likes === 'number' ? raw.likes : 0,
    comments: typeof raw.comments === 'number' ? raw.comments : 0,
    shares: typeof raw.shares === 'number' ? raw.shares : 0,
    saves: typeof raw.saves === 'number' ? raw.saves : 0,
    videoSrc: resolveAssetUrl(typeof raw.videoSrc === 'string' ? raw.videoSrc : undefined, fallback.videoSrc),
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

export async function fetchUserPostsApi(
  userIdOrUsername: string,
  userEmail?: string,
  signal?: AbortSignal,
): Promise<DesktopFeedItem[] | null> {
  if (!userIdOrUsername.trim()) return null
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/posts/user/${encodeURIComponent(userIdOrUsername.trim())}`,
      { headers: buildAuthHeaders(userEmail), signal },
    )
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
      mediaUrl: payload.media || '/assets/feed-videos/cat-plays.jpg',
      mediaAlt: payload.mediaAlt || payload.caption || '',
      videoUrl: payload.videoSrc ?? null,
      placeId: payload.placeId ?? null,
      placeName: payload.placeName ?? null,
      hashtags,
      extraHashtags: payload.extraHashtags ?? null,
      visibility: mapVisibility(payload.visibility),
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
    return (await res.json()) as { postId: string; liked: boolean; likes: number }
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
    return (await res.json()) as { postId: string; saved: boolean; saves: number }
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
