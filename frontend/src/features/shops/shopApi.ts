import { savedCollectionChanged } from '../profile/savedCollections'
import type { DayHours, ShopClosureItem } from '../profile/shop/shopRegistration'

export type ShopSummary = {
  id: string
  username: string
  name: string
  address: string | null
  phone: string | null
  openingHours: string | null
  imageUrl: string | null
  category: string | null
  description: string | null
  averageRating: number | null
  reviewCount: number
  latitude: number | null
  longitude: number | null
  contactEmail: string | null
  acceptingBookings: boolean
  isSaved: boolean
  followerCount: number
  isFollowing: boolean
  // Tên các dịch vụ đang hoạt động, ngăn cách bằng xuống dòng.
  serviceNames: string
}

export type SavedShop = {
  shopId: string
  description: string | null
  available: boolean
  name: string | null
  imageUrl: string | null
  address: string | null
  phone: string | null
  openingHours: string | null
  category: string | null
  averageRating: number | null
  reviewCount: number | null
  acceptingBookings: boolean | null
}

export type ShopDetails = ShopSummary & {
  ownerId: string
  photos: string[]
  weeklyHours: DayHours[]
  closures?: ShopClosureItem[]
  services: { id: string; name: string; price: number | null; description: string | null; durationMinutes: number | null; ignoreOpeningHours: boolean; pets: string }[]
  reviews: ShopReview[]
  reviewPage: number
  hasMoreReviews: boolean
}

export type ShopReview = {
  id: string
  reviewerName: string
  rating: number
  comment: string
  createdAt: string
  updatedAt: string
  replyContent: string | null
  replyCreatedAt: string | null
  replyUpdatedAt: string | null
}

export function shopBookingServices(shop?: ShopDetails) {
  return shop?.services.map(({ id, name, description, durationMinutes, price, ignoreOpeningHours, pets }) => ({
    id, name, ignoreOpeningHours, description: description ?? '', duration: durationMinutes ? `${durationMinutes} phút` : '', price, pets,
  })) ?? []
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal })
  if (!response.ok) {
    throw new Error(response.status === 404 ? 'Không tìm thấy cửa hàng.' : 'Không thể tải thông tin cửa hàng.')
  }
  return response.json()
}

export function getShops(signal: AbortSignal) {
  return get<ShopSummary[]>('/api/shops', signal)
}

export async function getSavedShops(signal: AbortSignal, accountId?: string) {
  const path = accountId ? `/api/users/${encodeURIComponent(accountId)}/saved-places` : '/api/me/saved-places'
  const items: SavedShop[] = []
  for (let page = 0; ; page++) {
    const response = await fetch(`${path}?page=${page}&size=100`, { signal, cache: 'no-store' })
    if (!response.ok) throw new Error('Không thể tải địa điểm đã lưu.')
    const result: { items: SavedShop[]; hasMore: boolean } = await response.json()
    items.push(...result.items)
    if (!result.hasMore) return items
  }
}

export function getShop(id: string, signal?: AbortSignal, page = 0) {
  return get<ShopDetails>(`/api/shops/${encodeURIComponent(id)}?page=${page}`, signal)
}

export function shopDetailsPath(id: string) {
  return `/shops/${encodeURIComponent(id)}/information`
}

export function shopProfilePath(id: string) {
  return `/shops/${encodeURIComponent(id)}/profile`
}

export async function setShopSaved(id: string, saved: boolean) {
  const response = await fetch(`/api/me/saved-places/${encodeURIComponent(id)}`, { method: saved ? 'PUT' : 'DELETE' })
  if (!response.ok) throw new Error('Không thể cập nhật địa điểm đã lưu.')
  savedCollectionChanged('places')
}

export type ShopStats = { followerCount: number; views: number; likes: number }
export type FollowShopResult = { following: boolean; followerCount: number }

export function getShopStats(id: string, signal?: AbortSignal) {
  return get<ShopStats>(`/api/shops/${encodeURIComponent(id)}/stats`, signal)
}

export async function followShop(id: string, following: boolean): Promise<FollowShopResult> {
  const response = await fetch(`/api/shops/${encodeURIComponent(id)}/follow`, { method: following ? 'PUT' : 'DELETE' })
  if (!response.ok) throw new Error('Không thể cập nhật trạng thái theo dõi.')
  return response.json()
}
