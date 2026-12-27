import { jsonRequest, ownerShopPath, shopJson } from '../shops/shopManagementApi'
import { notifyAppointmentsChanged } from './appointmentEvents'
import type { AppointmentDetails } from './bookingTypes'
import type { BookingItem } from './scheduledAppointments'
import type { HealthDraft, ShopAppointment } from './shopBookingData'
import type { AppointmentAction } from './shopBookingWorkflow'

type CareResult = { performed: string; findings?: string; notes?: string; medication?: string; instructions?: string; weight?: string; health?: HealthDraft }
export type AppointmentReview = { id: string; rating: number; comment: string }
type ReviewFields = Pick<AppointmentReview, 'rating' | 'comment'>
export type ServerAppointment = {
  id: string
  shopId: string
  shop: string
  address: string | null
  photo: string | null
  petId: string
  pet: string
  petAvatarUrl?: string | null
  customer: string
  phone: string | null
  notes: string | null
  status: string
  scheduledAt: string
  cancellation: AppointmentDetails['cancellation'] | null
  totalPrice: number | null
  priceKnown: boolean
  services: { id: string; name: string; price: number | null; durationMinutes: number | null }[]
  reviewId: string | null
  rating: number | null
  result: CareResult | null
  customerId: string
  rescheduleReason: string | null
  proposedAt: string | null
  rescheduleStatus: 'PROPOSED' | 'ACCEPTED' | 'DECLINED' | null
  requestedAt: string | null
  customerRescheduleReason: string | null
  customerRescheduleStatus: 'REQUESTED' | 'APPROVED' | 'REJECTED' | null
}

const mine = '/me/appointments'
const zone = 'Asia/Ho_Chi_Minh'
const date = new Intl.DateTimeFormat('en-GB', { timeZone: zone })
const hour = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
import { appointmentStatus } from './appointmentStatus'

export type RemotePetProfile = {
  id: string
  name: string
  species?: string
  breed?: string
  sex?: string
  age?: string
  weightKg?: number | null
  avatarUrl?: string | null
  careNotes?: string | null
  healthNotes?: string | null
  allergies?: string | null
}

export const serverTime = (day: string, time: string) => `${day}T${time}:00+07:00`
export const appointmentCode = (id: string) => id.length > 16 ? id.slice(-6).toUpperCase() : id
export const getMyAppointments = (signal?: AbortSignal) => shopJson<ServerAppointment[]>(mine, { signal, cache: 'no-store' })
export const getOwnerAppointments = (shopId: string, signal?: AbortSignal) =>
  shopJson<ServerAppointment[]>(`${ownerShopPath(shopId)}/appointments`, { signal, cache: 'no-store' })
export const getAppointment = (id: string, signal?: AbortSignal) =>
  shopJson<ServerAppointment>(`/appointments/${encodeURIComponent(id)}`, { signal, cache: 'no-store' })
export const getAppointmentSlots = (shopId: string, day: string, serviceIds: string[], signal?: AbortSignal) => {
  const query = new URLSearchParams({ day, serviceIds: serviceIds.join(',') })
  return shopJson<string[]>(`/shops/${encodeURIComponent(shopId)}/appointment-slots?${query}`, { signal, cache: 'no-store' })
}
export type BusySlot = { start: string; end: string }
export const getBusySlots = (shopId: string, day: string, signal: AbortSignal) =>
  shopJson<BusySlot[]>(`/shops/${encodeURIComponent(shopId)}/busy-slots?from=${day}&to=${day}`, { signal })
export const getOwnerAppointmentDetail = (shopId: string, id: string, signal?: AbortSignal) =>
  shopJson<ServerAppointment>(`${ownerShopPath(shopId)}/appointments/${encodeURIComponent(id)}`, { signal })

export const respondToMove = async (id: string, action: 'ACCEPT_MOVE' | 'DECLINE_MOVE') => {
  const updated = await shopJson<ServerAppointment>(`${mine}/${encodeURIComponent(id)}`, jsonRequest('PATCH', { action }))
  notifyAppointmentsChanged()
  return updated
}

export const requestCustomerReschedule = async (id: string, scheduledAt: string, reason: string) => {
  const updated = await shopJson<ServerAppointment>(
    `${mine}/${encodeURIComponent(id)}`,
    jsonRequest('PATCH', { action: 'REQUEST_MOVE', scheduledAt, reason }),
  )
  notifyAppointmentsChanged()
  return updated
}

const movableStatuses = new Set(['PENDING', 'CONFIRMED', 'RECEIVED'])
export const awaitsShopReschedule = (record: ServerAppointment) =>
  record.customerRescheduleStatus === 'REQUESTED' && Boolean(record.requestedAt) && movableStatuses.has(record.status)

export const rescheduleRejectionReason = 'Cửa hàng chưa sắp xếp được khung giờ này.'

export const decideCustomerReschedule = async (
  shopId: string,
  appointmentId: string,
  decision: 'APPROVE_MOVE' | 'REJECT_MOVE',
  reason?: string,
) => {
  const updated = await shopJson<ServerAppointment>(
    `${ownerShopPath(shopId)}/appointments/${encodeURIComponent(appointmentId)}`,
    jsonRequest('PATCH', { action: decision, reason }),
  )
  notifyAppointmentsChanged()
  return updated
}

export const getBookingPets = (signal: AbortSignal) => shopJson<{ id: string; name: string; species?: string }[]>('/me/pets', { signal })
export const getMyPetProfiles = (signal?: AbortSignal) => shopJson<RemotePetProfile[]>('/me/pets', { signal })
export const bookAppointment = async (input: {
  shopId: string; petId: string; serviceIds: string[]; scheduledAt: string; customer: string; phone: string; notes: string
}) => {
  const created = await shopJson<ServerAppointment>(mine, jsonRequest('POST', input))
  notifyAppointmentsChanged()
  return created
}
export const cancelMyAppointment = async (id: string, reason: string) => {
  const updated = await shopJson<ServerAppointment>(`${mine}/${id}`, jsonRequest('PATCH', { action: 'CANCEL', reason }))
  notifyAppointmentsChanged()
  return updated
}
export const getAppointmentReview = (id: string, signal: AbortSignal) => shopJson<AppointmentReview>(`${mine}/${id}/review`, { signal })
export const saveAppointmentReview = (record: ServerAppointment, review: ReviewFields) => shopJson<AppointmentReview>(
  `${mine}/${record.id}/review`, record.reviewId ? jsonRequest('PATCH', review) : jsonRequest('POST', { ...review, shopId: record.shopId }))

function serviceDetails(record: ServerAppointment) {
  const service = record.services.map(({ name }) => name).join(' · ')
  const services = record.services.map(({ name, price, durationMinutes }) => ({ name, price, duration: durationMinutes ?? 0 }))
  const price = record.priceKnown ? record.totalPrice : null
  const duration = record.services.some((item) => item.durationMinutes === null) ? undefined : services.reduce((sum, item) => sum + item.duration, 0)
  return { service, services, price, duration }
}

export function customerBookingItem(record: ServerAppointment): BookingItem {
  const details = serviceDetails(record)
  const time = new Date(record.scheduledAt)
  return {
    id: record.id, shopId: record.shopId, shop: record.shop, pet: record.pet, address: record.address ?? undefined,
    photo: record.petAvatarUrl ?? '', date: `${hour.format(time)} • ${date.format(time)}`,
    service: details.service, services: details.services, servicePrice: details.price,
    status: appointmentStatus(record.status), ownerDetails: { cancellation: record.cancellation ?? undefined },
  }
}

export function ownerBookingItem(record: ServerAppointment): ShopAppointment {
  const details = serviceDetails(record)
  const time = new Date(record.scheduledAt)
  const result = record.result
  return {
    id: record.id, reference: appointmentCode(record.id), customer: record.customer, pet: record.pet, petAvatarUrl: record.petAvatarUrl ?? undefined,
    phone: record.phone ?? undefined, notes: record.notes ?? undefined,
    conversationId: `shop:${record.shopId}:${record.customerId}`, date: `${date.format(time)} - ${hour.format(time)}`, service: details.service,
    services: details.services, price: details.price ?? undefined, duration: details.duration,
    status: appointmentStatus(record.status), details: { cancellation: record.cancellation ?? undefined },
    cancellationReason: record.cancellation?.reason, rescheduleReason: record.rescheduleReason ?? undefined,
    proposedAt: record.proposedAt ?? undefined, rescheduleStatus: record.rescheduleStatus ?? undefined,
    weight: result?.weight, health: result?.health ?? undefined,
    care: result ? { weight: result.weight ?? '', condition: result.findings ?? '', performed: result.performed, notes: result.notes ?? '' } : undefined,
  }
}

function buildCareResult(patch: Partial<ShopAppointment>): CareResult {
  const fields = patch.health?.fields
  return patch.care ? { performed: patch.care.performed, findings: patch.care.condition, notes: patch.care.notes, weight: patch.care.weight }
    : { performed: fields?.exam?.trim() || fields?.diagnosis?.trim() || '', findings: fields?.diagnosis, notes: fields?.notes,
      medication: patch.health?.medicines.map((medicine) => Object.values(medicine).filter(Boolean).join(' ')).filter(Boolean).join('\n'),
      instructions: fields?.instructions, weight: patch.weight, health: patch.health }
}

export async function changeOwnerAppointment(record: ServerAppointment, action: AppointmentAction) {
  const path = `${ownerShopPath(record.shopId)}/appointments/${record.id}`
  if (action.type === 'finish') {
    const result = action.patch ? buildCareResult(action.patch) : undefined
    await shopJson<void>(
      `/shop/appointments/${record.id}/complete`,
      result ? jsonRequest('POST', result) : { method: 'POST' },
    )
    notifyAppointmentsChanged()
    return getOwnerAppointmentDetail(record.shopId, record.id)
  }
  const data = action.type === 'move' ? { action: 'MOVE', scheduledAt: serverTime(action.slot.day, action.slot.time), reason: action.reason }
    : action.type === 'cancel' ? { ...action.details, action: 'CANCEL' } : { action: action.type.toUpperCase() }
  const updated = await shopJson<ServerAppointment>(path, jsonRequest('PATCH', data))
  notifyAppointmentsChanged()
  return updated
}

export async function saveAppointmentResult(record: ServerAppointment, patch: Partial<ShopAppointment>) {
  const result = buildCareResult(patch)
  await shopJson<void>(`/shop/appointments/${record.id}/result`, jsonRequest('PUT', result))
  notifyAppointmentsChanged()
  return getOwnerAppointmentDetail(record.shopId, record.id)
}
