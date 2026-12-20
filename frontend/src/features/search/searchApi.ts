import petsIcon from '../../assets/desktop-home/pets.png'
import shorthairImg from '../../assets/search/shorthair.jpg'
import type { DesktopFeedItem } from '../feed/feedData'
import { getDevSocialUser } from '../profile/socialApi'
import type { MapPlace } from '../places/mapPlaces'

export type UserSearchItem = {
  id: string
  username: string
  fullName: string
  avatarUrl: string | null
  bio: string
  isFriend: boolean
  requestSent: boolean
  followerCount: number
  likesCount: number
}

export type ShopSearchItem = {
  distanceKm: number | null
  id: string
  name: string
  imageUrl: string | null
  address: string | null
  averageRating: number | null
  reviewCount: number
  openNow: boolean
  acceptingBookings: boolean
  minPrice: number | null
  featuredServices: string[]
}

export type PostSearchItem = {
  id: string
  authorId: string
  author: string
  avatar: string | null
  media: string
  mediaAlt: string
  placeId: string | null
  placeName: string | null
  caption: string
  hashtags: string
  extraHashtags: string | null
  likes: number
  comments: number
  shares: number
  saves: number
  videoSrc: string | null
  liked: boolean
  saved: boolean
  visibility: string
  createdAt: string
}

const sortParamMap: Record<string, string> = {
  'Mức độ liên quan': 'relevance',
  'Số lượt thích': 'likes',
  'Ngày đăng': 'date',
}

const categoryParamMap: Record<string, string> = {
  'Tất cả': 'all',
  'Đã thích': 'liked',
  'Bạn bè': 'friends',
  'Cửa hàng đã follow': 'followed_shops',
}

const dateParamMap: Record<string, string> = {
  'Tất cả': 'all',
  '24 giờ qua': '24h',
  'Tuần này': 'week',
  'Tháng này': 'month',
  '3 tháng qua': '3m',
  '6 tháng qua': '6m',
}

function authHeaders(): HeadersInit {
  const devUserId = getDevSocialUser()
  return devUserId ? { 'X-Dev-User-Id': devUserId } : {}
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, headers: authHeaders() })
  if (!response.ok) {
    throw new Error('Không thể tải kết quả tìm kiếm.')
  }
  return response.json() as Promise<T>
}

export function searchUsersApi(q: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ q })
  return fetchJson<UserSearchItem[]>(`/api/users/search?${params}`, signal)
}

export async function searchShopsApi(q: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ q, size: '20' })
  const page = await fetchJson<{ items: ShopSearchItem[] }>(`/api/shops/search?${params}`, signal)
  return page.items
}

export function getShopSearchOptions(signal: AbortSignal) {
  return fetchJson<{ shopTypes: string[]; species: string[] }>('/api/shops/search/options', signal)
}

export function findShops(params: URLSearchParams, signal: AbortSignal) {
  return fetchJson<{ items: ShopSearchItem[]; hasMore: boolean }>(`/api/shops/search?${params}`, signal)
}

export function searchPostsApi(q: string, filters: Record<string, string>, signal?: AbortSignal) {
  const params = new URLSearchParams({
    q,
    sort: sortParamMap[filters.sort] ?? 'relevance',
    category: categoryParamMap[filters['video-category']] ?? 'all',
    date: dateParamMap[filters.date] ?? 'all',
  })
  return fetchJson<PostSearchItem[]>(`/api/posts/search?${params}`, signal)
}

export async function sendFriendRequestApi(recipientId: string) {
  const devUserId = getDevSocialUser()
  if (!devUserId) return false
  const response = await fetch('/api/friend-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Dev-User-Id': devUserId },
    body: JSON.stringify({ recipientId, note: null }),
  })
  return response.ok || response.status === 409
}

export function toFeedItem(item: PostSearchItem): DesktopFeedItem {
  return {
    id: item.id,
    authorId: item.authorId,
    liked: item.liked,
    saved: item.saved,
    author: item.author,
    avatar: item.avatar || petsIcon,
    media: item.media || shorthairImg,
    mediaAlt: item.mediaAlt || item.caption || item.author,
    placeId: item.placeId ? (item.placeId as MapPlace['id']) : undefined,
    placeName: item.placeName ?? undefined,
    caption: item.caption,
    hashtags: item.hashtags,
    extraHashtags: item.extraHashtags ?? undefined,
    likes: item.likes,
    comments: item.comments,
    shares: item.shares,
    saves: item.saves,
    videoSrc: item.videoSrc || '',
    createdAt: item.createdAt,
  }
}
