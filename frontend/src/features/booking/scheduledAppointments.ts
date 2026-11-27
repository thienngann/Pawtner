import type { bookingShops } from './bookingShops'
import type { Appointment } from './BookingDialogs'

export type BookingItem = Appointment & {
  shopId: keyof typeof bookingShops
  photo: string
  address?: string
}

export type ScheduledAppointment = BookingItem & {
  customer: string
  phone: string
  notes: string
}

const storageKey = 'pawtner-scheduled-appointments'

export function readScheduledAppointments(): ScheduledAppointment[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

export function addScheduledAppointment(appointment: ScheduledAppointment) {
  localStorage.setItem(storageKey, JSON.stringify([appointment, ...readScheduledAppointments()]))
}

export function cancelScheduledAppointment(id: string) {
  const items = readScheduledAppointments()
  if (items.some((item) => item.id === id)) {
    localStorage.setItem(storageKey, JSON.stringify(items.map((item) =>
      item.id === id ? { ...item, status: 'Đã hủy' } : item,
    )))
  }
}
