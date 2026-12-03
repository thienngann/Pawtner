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
}

export type ShopDetails = ShopSummary & {
  services: { id: string; name: string; price: number; description: string | null; durationMinutes: number | null }[]
  reviews: { id: string; reviewerName: string; rating: number; comment: string; createdAt: string }[]
}

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal })
  if (!response.ok) {
    throw new Error(response.status === 404 ? 'Không tìm thấy cửa hàng.' : 'Không thể tải thông tin cửa hàng.')
  }
  return response.json()
}

export function getShops(signal: AbortSignal) {
  return get<ShopSummary[]>('/api/shops', signal)
}

export function getShop(id: string, signal: AbortSignal) {
  return get<ShopDetails>(`/api/shops/${encodeURIComponent(id)}`, signal)
}

export function shopDetailsPath(id: string) {
  return `/shops/${encodeURIComponent(id)}/information`
}