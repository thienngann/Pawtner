import type { Appointment, AppointmentDetails } from './bookingTypes'
import type { ShopAppointment } from './shopBookingData'
import { notifyAppointmentsChanged } from './appointmentEvents'

export type BookingItem = Appointment & {
  shopId: string
  photo: string
  address?: string
  servicePrice?: number | null
  ownerDetails?: Pick<AppointmentDetails, 'cancellation'>
}

export type ScheduledAppointment = BookingItem & {
  customer: string
  phone: string
  notes: string
  duration?: number
  ownerDetails?: AppointmentDetails
  shopUpdate?: Partial<ShopAppointment>
}

const storageKey = 'pawtner-scheduled-appointments'

export function readCustomerAppointments(_includeSamples = false): BookingItem[] {
  return readScheduledAppointments(false)
}

export function readScheduledAppointments(_includeSamples = false): ScheduledAppointment[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(items) ? items.filter((item) => !String(item?.id ?? '').startsWith('PWT-MAU-')) : []
  } catch {
    return []
  }
}

export function addScheduledAppointment(appointment: ScheduledAppointment) {
  localStorage.setItem(storageKey, JSON.stringify([appointment, ...readScheduledAppointments()]))
  notifyAppointmentsChanged()
}

export function updateScheduledAppointment(id: string, update: (item: ScheduledAppointment) => ScheduledAppointment) {
  const records = readScheduledAppointments()
  if (!records.some((item) => item.id === id)) throw new Error('Lịch hẹn không còn khả dụng.')
  localStorage.setItem(storageKey, JSON.stringify(records.map((item) => item.id === id ? update(item) : item)))
  notifyAppointmentsChanged()
}

export function cancelCustomerAppointment(id: string) {
  const canCancel = (item: BookingItem) => item.id === id
    && (item.status === 'Chờ xác nhận' || item.status === 'Đã xác nhận')
  const items = readScheduledAppointments()
  if (items.some(canCancel)) {
    localStorage.setItem(storageKey, JSON.stringify(items.map((item) =>
      canCancel(item) ? { ...item, status: 'Đã hủy' } : item,
    )))
  }
  notifyAppointmentsChanged()
}
