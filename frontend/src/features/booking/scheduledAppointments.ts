import groomingPhoto from '../../assets/search/window-pets.jpg'
import checkupPhoto from '../../assets/search/pets.jpg'
import { bookingShops } from './bookingShops'
import type { Appointment } from './bookingTypes'
import { readPreference } from '../settings/accountPreferences'

export type BookingItem = Appointment & {
  shopId: keyof typeof bookingShops
  photo: string
  address?: string
  servicePrice?: number | null
}

export type ScheduledAppointment = BookingItem & {
  customer: string
  phone: string
  notes: string
}

const storageKey = 'pawtner-scheduled-appointments'
const canceledSamplesKey = 'canceled-sample-appointments'

const initialAppointments: BookingItem[] = [
  {
    id: 'PWT-241106-01',
    service: 'Tắm & vệ sinh toàn diện',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: groomingPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '14:30 • 07/11/2025',
    status: 'Chờ xác nhận',
  },
  {
    id: 'PWT-241029-12',
    service: 'Khám sức khỏe tổng quát',
    shop: bookingShops.petpro.name,
    shopId: 'petpro',
    photo: checkupPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '16:00 • 29/10/2025',
    status: 'Hoàn thành',
  },
  {
    id: 'PWT-241108-03',
    service: 'Cắt tỉa lông',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: groomingPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '09:00 • 08/11/2025',
    status: 'Đã xác nhận',
  },
  {
    id: 'PWT-241031-06',
    service: 'Vệ sinh tai và cắt móng',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: groomingPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '15:30 • 31/10/2025',
    status: 'Đã hủy',
  },
]

export function readCustomerAppointments(): BookingItem[] {
  const canceled = readPreference<string[]>(canceledSamplesKey, [])
  return [
    ...readScheduledAppointments(),
    ...initialAppointments.map((item) => canceled.includes(item.id) ? { ...item, status: 'Đã hủy' as const } : item),
  ]
}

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

export function cancelCustomerAppointment(id: string) {
  const items = readScheduledAppointments()
  if (items.some((item) => item.id === id)) {
    localStorage.setItem(storageKey, JSON.stringify(items.map((item) =>
      item.id === id ? { ...item, status: 'Đã hủy' } : item,
    )))
  } else if (initialAppointments.some((item) => item.id === id && item.status === 'Chờ xác nhận')) {
    const canceled = readPreference<string[]>(canceledSamplesKey, [])
    localStorage.setItem(`pawtner:settings:${canceledSamplesKey}`, JSON.stringify([...new Set([...canceled, id])]))
  }
}
