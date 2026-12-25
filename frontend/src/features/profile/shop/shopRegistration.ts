import { getAuthSession, refreshAuthSession } from '../../auth/authSession'
import { ownShopProfilePath, setShopOwner } from './shopProfileData'

export const shopStatuses = { pending: 'Chờ duyệt', approved: 'Đã phê duyệt', rejected: 'Đã từ chối' }
export type ShopReviewDecision = Exclude<keyof typeof shopStatuses, 'pending'>
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export const shopRegistrationPath = '/shop/register'

export async function switchToShopAccount() {
  const user = getAuthSession()?.user.id
  await refreshAuthSession()
  if (!user || getAuthSession()?.user.id !== user) return '/login'
  if (getAuthSession()?.user.role !== 'SHOP_OWNER') return shopRegistrationPath
  setShopOwner(true)
  return ownShopProfilePath
}

export type Coordinates = { lat: number; lng: number }
export type ImportantFields = {
  name: string
  category: string
  address: string
  lat: number | null
  lng: number | null
}
export type ShopHours = { opensAt: string; closesAt: string }
export type DayHours = ShopHours & { isoDay: number }
export type ShopClosureItem = {
  id: string
  mode: 'days' | 'from-now'
  startDate: string | null
  endDate: string | null
  startAt: string
  endAt: string
  reason: string | null
}
export type ShopRegistrationDetails = ImportantFields & Coordinates & ShopHours & {
  phone: string
  description?: string
  email?: string
}
export type ShopAttachment = { id: string; filename: string; url: string }
export type ShopRegistration = {
  id: string
  email: string
  details: ShopRegistrationDetails
  status: ReviewStatus
  shopId: string | null
  submittedAt: string
  reviewedAt: string | null
  reviewNote: string | null
  license: ShopAttachment
  photos: ShopAttachment[]
}

export type ShopUpdate = {
  id: string
  shopId: string
  email: string
  previous: ImportantFields
  proposed: ImportantFields
  status: ReviewStatus | 'SUPERSEDED'
  submittedAt: string
  reviewedAt: string | null
  reviewNote: string | null
  license: ShopAttachment | null
}

export type OwnedShop = {
  shop: ImportantFields & {
    id: string
    username: string
    phone: string | null
    description: string | null
    email: string | null
    imageUrl: string | null
    openingHours: string | null
    approvedAt: string | null
  }
  hours: ShopHours | null
  weeklyHours: DayHours[]
  photos: ShopAttachment[]
  license: ShopAttachment | null
  history: ShopUpdate[]
  closures?: ShopClosureItem[]
}

export async function shopRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  if (!response.ok) {
    const details = await response.json().catch(() => null)
    throw new Error(details?.message ?? 'Không thể xử lý yêu cầu cửa hàng. Vui lòng thử lại.')
  }
  return response.json()
}

export function attachmentBody(key: string, data: object, license?: File, photos: File[] = []) {
  const body = new FormData()
  body.append(key, new Blob([JSON.stringify(data)], { type: 'application/json' }))
  if (license) body.append('license', license)
  for (const photo of photos) body.append('photos', photo)
  return body
}

export function listMyRegistrations(signal?: AbortSignal) {
  return shopRequest<ShopRegistration[]>('/shop-applications/me', { signal, cache: 'no-store' })
}

export function listShopRegistrations(signal?: AbortSignal) {
  return shopRequest<ShopRegistration[]>('/admin/shop-applications', { signal, cache: 'no-store' })
}

export function listShopUpdates(signal?: AbortSignal) {
  return shopRequest<ShopUpdate[]>('/admin/shop-update-requests', { signal, cache: 'no-store' })
}

export type ShopReview = { id: string; name: string; address: string; email: string; date: string; status: keyof typeof shopStatuses; note: string | null } & (
  { type: 'REGISTRATION'; application: ShopRegistration } | { type: 'UPDATE'; change: ShopUpdate }
)

export async function listShopReviews(signal?: AbortSignal): Promise<ShopReview[]> {
  const [applications, changes] = await Promise.all([listShopRegistrations(signal), listShopUpdates(signal)])
  const rows: ShopReview[] = [
    ...applications.map((application): ShopReview => ({
      id: application.id, type: 'REGISTRATION', name: application.details.name, address: application.details.address,
      email: application.email, date: application.submittedAt, status: application.status.toLowerCase() as keyof typeof shopStatuses,
      note: application.reviewNote, application,
    })),
    ...changes.map((change): ShopReview => ({
      id: change.id, type: 'UPDATE', name: change.proposed.name, address: change.proposed.address,
      email: change.email, date: change.submittedAt, status: change.status.toLowerCase() as keyof typeof shopStatuses,
      note: change.reviewNote, change,
    })),
  ]
  return rows.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}

export function reviewShopRequest(type: 'REGISTRATION' | 'UPDATE', id: string, status: ShopReviewDecision, note: string) {
  const resource = type === 'REGISTRATION' ? 'shop-applications' : 'shop-update-requests'
  return shopRequest(`/admin/${resource}/${id}/decision`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: status.toUpperCase(), note }),
  })
}

export function submitShopRegistration(details: ShopRegistrationDetails, license: File, photos: File[]) {
  return shopRequest<ShopRegistration>('/shop-applications', { method: 'POST', body: attachmentBody('details', details, license, photos) })
}

export function updatePendingShopRegistration(details: ShopRegistrationDetails, license: File | undefined, photos: File[]) {
  return shopRequest<ShopRegistration>('/shop-applications/pending', { method: 'PUT', body: attachmentBody('details', details, license, photos) })
}
