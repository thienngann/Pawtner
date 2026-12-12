import type { ShopReview } from './shopApi'

export class ShopApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(message: string, status: number, fieldErrors: Record<string, string>) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export async function shopJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  if (!response.ok) {
    const details = await response.json().catch(() => null) as { message?: string; fieldErrors?: Record<string, string> } | null
    throw new ShopApiError(details?.message ?? 'Không thể xử lý yêu cầu. Vui lòng thử lại.', response.status, details?.fieldErrors ?? {})
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

export function jsonRequest(method: 'POST' | 'PATCH' | 'PUT', data: object): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Không thể xử lý yêu cầu.'
export const ownerShopPath = (shopId: string) => `/owner/shops/${encodeURIComponent(shopId)}`

export type ServiceFields = {
  name: string
  price: number
  durationMinutes: number
  description: string
  category: string
  pets: string
}
export type OwnerService = Omit<ServiceFields, 'price' | 'durationMinutes' | 'description' | 'category'> & {
  id: string
  shopId: string
  price: number | null
  durationMinutes: number | null
  description: string | null
  category: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}
export type OwnerShopReview = ShopReview & { petName?: string; serviceName?: string }
export type ReviewPage = {
  items: OwnerShopReview[]
  averageRating: number | null
  reviewCount: number
  repliedCount?: number
  recentCount?: number
  matchedCount?: number
  ratingCounts?: number[]
  page: number
  hasMore: boolean
}
export type ShopReply = { reviewId: string; content: string; createdAt: string; updatedAt: string }
