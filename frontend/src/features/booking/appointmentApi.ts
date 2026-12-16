import { jsonRequest, ownerShopPath, shopJson } from '../shops/shopManagementApi'
import type { Appointment, AppointmentDetails } from './bookingTypes'
import type { BookingItem } from './scheduledAppointments'
import type { HealthDraft, ShopAppointment } from './shopBookingData'
import type { AppointmentAction } from './shopBookingWorkflow'
import groomingPhoto from '../../assets/booking/grooming.png'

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
  customer: string
  phone: string | null
  notes: string | null
  status: string
  scheduledAt: string
  cancellation: AppointmentDetails['cancellation'] | null
  services: { id: string; name: string; price: number | null; durationMinutes: number | null }[]
  reviewId: string | null
  rating: number | null
  result: CareResult | null
  customerId: string
  rescheduleReason: string | null
}

const mine = '/me/appointments'
const zone = 'Asia/Ho_Chi_Minh'
const date = new Intl.DateTimeFormat('en-GB', { timeZone: zone })
const hour = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const statuses: Partial<Record<string, Appointment['status']>> = {
  PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', IN_PROGRESS: 'Đang thực hiện', COMPLETED: 'Hoàn thành',
}

export const serverTime = (day: string, time: string) => `${day}T${time}:00+07:00`
export const getMyAppointments = (signal?: AbortSignal) => shopJson<ServerAppointment[]>(mine, { signal })
export const getOwnerAppointments = (shopId: string, signal?: AbortSignal) =>
  shopJson<ServerAppointment[]>(`${ownerShopPath(shopId)}/appointments`, { signal })
export const getBookingPets = (signal: AbortSignal) => shopJson<{ id: string; name: string }[]>('/me/pets', { signal })
export const bookAppointment = (input: {
  shopId: string; petId: string; serviceIds: string[]; scheduledAt: string; customer: string; phone: string; notes: string
}) => shopJson<ServerAppointment>(mine, jsonRequest('POST', input))
export const cancelMyAppointment = (id: string, reason: string) => shopJson<ServerAppointment>(
  `${mine}/${id}`, jsonRequest('PATCH', { action: 'CANCEL', reason }))
export const getAppointmentReview = (id: string, signal: AbortSignal) => shopJson<AppointmentReview>(`${mine}/${id}/review`, { signal })
export const saveAppointmentReview = (record: ServerAppointment, review: ReviewFields) => shopJson<AppointmentReview>(
  `${mine}/${record.id}/review`, record.reviewId ? jsonRequest('PATCH', review) : jsonRequest('POST', { ...review, shopId: record.shopId }))

function serviceDetails(record: ServerAppointment) {
  const service = record.services.map(({ name }) => name).join(' · ')
  const services = record.services.map(({ name, price, durationMinutes }) => ({ name, price, duration: durationMinutes ?? 0 }))
  const price = services.some((item) => item.price === null) ? null : services.reduce((sum, item) => sum + (item.price ?? 0), 0)
  const duration = record.services.some((item) => item.durationMinutes === null) ? undefined : services.reduce((sum, item) => sum + item.duration, 0)
  return { service, services, price, duration }
}

export function customerBookingItem(record: ServerAppointment): BookingItem {
  const details = serviceDetails(record)
  const time = new Date(record.scheduledAt)
  return {
    id: record.id, shopId: record.shopId, shop: record.shop, pet: record.pet, address: record.address ?? undefined,
    photo: record.photo ?? groomingPhoto, date: `${hour.format(time)} • ${date.format(time)}`,
    service: details.service, services: details.services, servicePrice: details.price,
    status: statuses[record.status] ?? 'Đã hủy', ownerDetails: { cancellation: record.cancellation ?? undefined },
  }
}

export function ownerBookingItem(record: ServerAppointment): ShopAppointment {
  const details = serviceDetails(record)
  const time = new Date(record.scheduledAt)
  const result = record.result
  return {
    id: record.id, customer: record.customer, pet: record.pet, phone: record.phone ?? undefined, notes: record.notes ?? undefined,
    conversationId: record.customerId, date: `${date.format(time)} - ${hour.format(time)}`, service: details.service,
    services: details.services, price: details.price ?? undefined, duration: details.duration,
    status: statuses[record.status] ?? 'Đã hủy', details: { cancellation: record.cancellation ?? undefined },
    cancellationReason: record.cancellation?.reason, rescheduleReason: record.rescheduleReason ?? undefined,
    weight: result?.weight, health: result?.health ?? undefined,
    care: result ? { weight: result.weight ?? '', condition: result.findings ?? '', performed: result.performed, notes: result.notes ?? '' } : undefined,
  }
}

export async function changeOwnerAppointment(record: ServerAppointment, action: AppointmentAction) {
  const path = `${ownerShopPath(record.shopId)}/appointments/${record.id}`
  if (action.type === 'finish') {
    await shopJson<void>(`/shop/appointments/${record.id}/complete`, { method: 'POST' })
    return { ...record, status: 'COMPLETED' }
  }
  const data = action.type === 'move' ? { action: 'MOVE', scheduledAt: serverTime(action.slot.day, action.slot.time), reason: action.reason }
    : action.type === 'cancel' ? { ...action.details, action: 'CANCEL' } : { action: action.type.toUpperCase() }
  return shopJson<ServerAppointment>(path, jsonRequest('PATCH', data))
}

export async function saveAppointmentResult(record: ServerAppointment, patch: Partial<ShopAppointment>) {
  const fields = patch.health?.fields
  const result: CareResult = patch.care ? { performed: patch.care.performed, findings: patch.care.condition, notes: patch.care.notes, weight: patch.care.weight }
    : { performed: fields?.exam?.trim() || fields?.diagnosis?.trim() || '', findings: fields?.diagnosis, notes: fields?.notes,
      medication: patch.health?.medicines.map((medicine) => Object.values(medicine).filter(Boolean).join(' ')).filter(Boolean).join('\n'),
      instructions: fields?.instructions, weight: patch.weight, health: patch.health }
  await shopJson<void>(`/shop/appointments/${record.id}/result`, jsonRequest('PUT', result))
  return { ...record, result }
}
