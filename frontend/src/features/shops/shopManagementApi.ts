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

export type ShopAnalyticsOverview = {
  totalAppointments: number
  pendingCount: number
  confirmedCount: number
  inProgressCount: number
  completedCount: number
  cancelledCount: number
  uniqueCustomers: number
  estimatedRevenue: number
  averageRating: number | null
  reviewCount: number
  unpricedCount: number
}

export type ShopPeakHourStat = {
  hourSlot: string
  appointmentCount: number
  sharePercent: number
}

export type ShopAnalyticsInsights = {
  averageOrderValue: number
  completionRate: number
  cancellationRate: number
  repeatCustomers: number
  repeatCustomerRate: number
  peakHours: ShopPeakHourStat[]
}

export type ShopDailyRevenuePoint = {
  date: string
  revenue: number
  completedCount: number
  totalCount: number
}

export type ShopServiceStat = {
  serviceName: string
  bookingCount: number
  revenue: number
  revenueSharePercent: number
}

export type ShopPetTypeStat = {
  petType: string
  visitCount: number
  sharePercent: number
}

export type ShopInvoiceRecord = {
  appointmentId: string
  scheduledAt: string
  customer: string
  pet: string
  service: string
  subtotal: number | null
}

export type ShopRecentAppointmentItem = {
  id: string
  scheduledAt: string
  customer: string
  pet: string
  service: string
  status: string
  amount: number | null
}

export type ShopAnalyticsResponse = {
  from: string | null
  to: string | null
  overview: ShopAnalyticsOverview
  insights: ShopAnalyticsInsights
  dailyRevenue: ShopDailyRevenuePoint[]
  topServices: ShopServiceStat[]
  topPets: ShopPetTypeStat[]
  invoices: ShopInvoiceRecord[]
  recentAppointments: ShopRecentAppointmentItem[]
  taxRate: number
  taxAmount: number
  grandTotal: number
}

export function getShopAnalytics(
  shopId: string,
  range?: { from?: string; to?: string },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams()
  if (range?.from) params.set('from', range.from)
  if (range?.to) params.set('to', range.to)
  const query = params.toString()
  return shopJson<ShopAnalyticsResponse>(`${ownerShopPath(shopId)}/analytics${query ? `?${query}` : ''}`, { signal })
}

export type ServiceFields = {
  name: string
  price: number | null
  ignoreOpeningHours: boolean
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

export const getShopTaxRate = (shopId: string, signal?: AbortSignal) =>
  shopJson<{ taxRate: number }>(`${ownerShopPath(shopId)}/tax-rate`, { signal })
export const updateShopTaxRate = (shopId: string, taxRate: number) =>
  shopJson<{ taxRate: number }>(`${ownerShopPath(shopId)}/tax-rate`, jsonRequest('PATCH', { taxRate }))
