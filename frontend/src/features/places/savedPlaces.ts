import { savedCollectionChanged, savedRequestHeaders, useSavedCollection } from '../profile/savedCollections'

export type SavedPlace = {
  shopId: string
  available: boolean
  name: string | null
  imageUrl: string | null
  openNow: boolean | null
  acceptingBookings: boolean | null
  averageRating: number | null
  reviewCount: number | null
  description: string | null
  address: string | null
  openingHours: string | null
  phone: string | null
}

async function loadSavedPlaces(owner: string | undefined, signal: AbortSignal) {
  const path = owner ? `/api/users/${encodeURIComponent(owner)}/saved-places` : '/api/me/saved-places'
  const places: SavedPlace[] = []
  for (let page = 0; ; page++) {
    const response = await fetch(`${path}?page=${page}`, { signal, headers: savedRequestHeaders() })
    if (!response.ok) throw new Error('Không thể tải địa điểm đã lưu.')
    const data: { items: SavedPlace[]; hasMore: boolean } = await response.json()
    places.push(...data.items)
    if (!data.hasMore) return places
  }
}

export function useSavedPlaces(owner?: string) {
  return useSavedCollection('places', loadSavedPlaces, owner)
}

export async function setPlaceSaved(shopId: string, saved: boolean) {
  const response = await fetch(`/api/me/saved-places/${encodeURIComponent(shopId)}`, {
    method: saved ? 'PUT' : 'DELETE',
    headers: savedRequestHeaders(),
  })
  if (!response.ok) throw new Error('Không thể cập nhật địa điểm đã lưu.')
  savedCollectionChanged('places')
}
