import groomingPhoto from '../../assets/booking/grooming.png'
import stylingPhoto from '../../assets/booking/styling.png'
import checkupPhoto from '../../assets/booking/checkup.png'
import nailsPhoto from '../../assets/booking/nails.png'
import { bookingShops } from './bookingShops'
import type { Appointment, AppointmentDetails } from './bookingTypes'
import { readPreference } from '../settings/accountPreferences'

export type BookingItem = Appointment & {
  shopId: keyof typeof bookingShops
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
    id: 'PWT-241108-03',
    service: 'Cắt tỉa lông',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: stylingPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '09:00 • 08/11/2025',
    status: 'Đã xác nhận',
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
    id: 'PWT-241031-06',
    service: 'Vệ sinh tai và cắt móng',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: nailsPhoto,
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

export function updateScheduledAppointment(id: string, update: (item: ScheduledAppointment) => ScheduledAppointment) {
  const records = readScheduledAppointments()
  if (!records.some((item) => item.id === id)) throw new Error('Lịch hẹn không còn khả dụng.')
  localStorage.setItem(storageKey, JSON.stringify(records.map((item) => item.id === id ? update(item) : item)))
}

export function cancelCustomerAppointment(id: string) {
  const canCancel = (item: BookingItem) => item.id === id
    && (item.status === 'Chờ xác nhận' || item.status === 'Đã xác nhận')
  const items = readScheduledAppointments()
  if (items.some(canCancel)) {
    localStorage.setItem(storageKey, JSON.stringify(items.map((item) =>
      canCancel(item) ? { ...item, status: 'Đã hủy' } : item,
    )))
  } else if (initialAppointments.some(canCancel)) {
    const canceled = readPreference<string[]>(canceledSamplesKey, [])
    localStorage.setItem(`pawtner:settings:${canceledSamplesKey}`, JSON.stringify([...new Set([...canceled, id])]))
  }
}
