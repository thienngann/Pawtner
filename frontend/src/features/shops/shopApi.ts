import type { DayHours } from '../profile/shop/shopRegistration'

export type ShopSummary = {
  id: string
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
}

export type ShopDetails = ShopSummary & {
  photos: string[]
  weeklyHours: DayHours[]
  services: { id: string; name: string; price: number | null; description: string | null; durationMinutes: number | null }[]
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
  return shop?.services.map(({ id, name, description, durationMinutes, price }) => ({
    id, name, description: description ?? '', duration: durationMinutes ? `${durationMinutes} phút` : '', price,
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
}
