import groomingPhoto from '../../assets/booking/grooming.png'
import stylingPhoto from '../../assets/booking/styling.png'
import checkupPhoto from '../../assets/booking/checkup.png'
import nailsPhoto from '../../assets/booking/nails.png'
import { bookingShops } from './bookingShops'
import type { Appointment, AppointmentDetails, BookedService } from './bookingTypes'
import { shopToday } from './shopBookingData'
import type { ShopAppointment } from './shopBookingData'
import { readPreference } from '../settings/accountPreferences'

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
const canceledSamplesKey = 'canceled-sample-appointments'

const bath: BookedService = { name: 'Tắm vệ sinh', price: 250000, duration: 60 }
const grooming: BookedService = { name: 'Tắm & cắt tỉa', price: 350000, duration: 90 }
const earsAndNails: BookedService = { name: 'Vệ sinh tai & móng', price: 100000, duration: 30 }
const coatBath: BookedService = { name: 'Tắm dưỡng lông', price: 320000, duration: 75 }

function multiServiceSamples(): ScheduledAppointment[] {
  const day = shopToday()
  const examples = [
    { id: 'PWT-MAU-01', time: '08:00', status: 'Chờ xác nhận', pet: 'Việt Việt • Corgi', photo: groomingPhoto, services: [bath, earsAndNails] },
    { id: 'PWT-MAU-02', time: '10:00', status: 'Đã xác nhận', pet: 'Miu', photo: stylingPhoto, services: [grooming, earsAndNails] },
    { id: 'PWT-MAU-03', time: '14:00', status: 'Chờ xác nhận', pet: 'Việt Việt • Corgi', photo: nailsPhoto, services: [coatBath, earsAndNails] },
  ] as const

  return examples.map(({ time, services, ...example }) => ({
    ...example,
    shopId: 'petlovers',
    shop: bookingShops.petlovers.name,
    address: '123 Nguyễn Đình Chiểu, Phường Xuân Hòa, TP. Hồ Chí Minh',
    customer: 'Đỗ Mỹ Diệu',
    phone: '',
    notes: '',
    date: `${time} • ${day}`,
    service: services.map(({ name }) => name).join(' · '),
    services: [...services],
    servicePrice: services.reduce((total, { price }) => total + (price ?? 0), 0),
    duration: services.reduce((total, { duration }) => total + duration, 0),
  }))
}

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

export function readCustomerAppointments(includeSamples = true): BookingItem[] {
  if (!includeSamples) return readScheduledAppointments(false)
  const canceled = readPreference<string[]>(canceledSamplesKey, [])
  return [
    ...readScheduledAppointments(),
    ...initialAppointments.map((item) => canceled.includes(item.id) ? { ...item, status: 'Đã hủy' as const } : item),
  ]
}

export function readScheduledAppointments(includeSamples = true): ScheduledAppointment[] {
  const samples = includeSamples ? multiServiceSamples() : []
  let records: ScheduledAppointment[] = []
  try {
    const items: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(items)) records = items
  } catch {
    return samples
  }
  if (!includeSamples) return records.filter(({ id }) => !id.startsWith('PWT-MAU-'))
  const missing = samples.filter(({ id }) => !records.some((record) => record.id === id))
  if (!missing.length) return records

  const appointments = [...records, ...missing]
  try {
    localStorage.setItem(storageKey, JSON.stringify(appointments))
  } catch {
    // Keep the samples visible when storage is unavailable.
  }
  return appointments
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
