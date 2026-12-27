import type { ShopAppointment } from './shopBookingData'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'

export const canEditShopRecord = (item: Pick<ShopAppointment, 'status'>) => item.status === 'Đang thực hiện'
export const isHealthAppointment = (item: ShopAppointment) => item.medical ?? /kham|tiem|suc khoe/.test(normalizeSearch(item.service))

export const shopStatuses: ShopAppointment['status'][] = [
  'Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận', 'Đang thực hiện',
  'Hoàn thành', 'Đã trả thú cưng', 'Đã hủy', 'Đã hết hạn', 'Vắng mặt',
]
export type BookingAction = 'confirm' | 'receive' | 'start' | 'finish' | 'complete_return' | 'change' | 'cancel'
type BookingActionOption = { type: BookingAction; label: string }
export function getShopBookingActions(status: ShopAppointment['status']): { primary?: BookingActionOption; secondary: BookingActionOption[] } {
  const cancel: BookingActionOption = { type: 'cancel', label: 'Hủy lịch' }
  const change: BookingActionOption = { type: 'change', label: 'Đổi lịch' }
  if (status === 'Chờ xác nhận') return { primary: { type: 'confirm', label: 'Xác nhận' }, secondary: [change, cancel] }
  if (status === 'Đã xác nhận') return { primary: { type: 'receive', label: 'Tiếp nhận' }, secondary: [change, cancel] }
  if (status === 'Đã tiếp nhận') return { primary: { type: 'start', label: 'Bắt đầu' }, secondary: [change, cancel] }
  if (status === 'Đang thực hiện') return { primary: { type: 'finish', label: 'Hoàn tất' }, secondary: [cancel] }
  if (status === 'Hoàn thành') return { primary: { type: 'complete_return', label: 'Đã trả thú cưng' }, secondary: [] }
  return { secondary: [] }
}
// Mirrors the server rule: a service can only start within 30 minutes before the appointment time (Vietnam time).
const startOpensAt = (item: Pick<ShopAppointment, 'date'>) => {
  const { date, time } = dateParts(item)
  return Date.parse(`${isoDate(date)}T${time}:00+07:00`) - 30 * 60 * 1000
}
export const canStartAppointment = (item: Pick<ShopAppointment, 'date'>, now = Date.now()) => now >= startOpensAt(item)
const startFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', hourCycle: 'h23',
})
export const startOpensLabel = (item: Pick<ShopAppointment, 'date'>) => {
  const parts = Object.fromEntries(startFormat.formatToParts(startOpensAt(item)).map(({ type, value }) => [type, value]))
  return `${parts.hour}:${parts.minute} ${parts.day}/${parts.month}`
}
export const statusLabel = (status: ShopAppointment['status']) => status === 'Hoàn thành' ? 'Đã hoàn thành' : status
export const formatMoney = (price?: number) => price === undefined ? 'Theo chỉ định' : `${new Intl.NumberFormat('vi-VN').format(price)}đ`
export const dateParts = (item: Pick<ShopAppointment, 'date'>) => {
  const [date, time = '08:00'] = item.date.split(' - ')
  return { date, time }
}
export const timeMinutes = (time: string) => { const [hours, minutes] = time.split(':').map(Number); return hours * 60 + minutes }
export const minutesTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export const endTime = (item: ShopAppointment) => minutesTime(timeMinutes(dateParts(item).time) + (item.duration ?? 60))
export const isoDate = (date: string) => date.split('/').reverse().join('-')
export const displayDate = (date: string) => date.split('-').reverse().join('/')
export const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
export const fromDate = (date: string) => new Date(`${date}T12:00:00`)
export function addDays(date: string, count: number) {
  const next = fromDate(date)
  next.setDate(next.getDate() + count)
  return localDate(next)
}
export function sortAppointments(items: ShopAppointment[]) {
  return [...items].sort((a, b) => shopStatuses.indexOf(a.status) - shopStatuses.indexOf(b.status)
    || `${isoDate(dateParts(a).date)} ${dateParts(a).time}`.localeCompare(`${isoDate(dateParts(b).date)} ${dateParts(b).time}`)
    || a.id.localeCompare(b.id))
}
export type ShopBookingFilter =
  | 'Sắp tới'
  | 'Chờ xác nhận'
  | 'Đã tiếp nhận'
  | 'Đang thực hiện'
  | 'Tất cả'
  | 'Đã hoàn thành'
  | 'Đã trả thú cưng'
  | 'Đã hủy'
  | 'Đã hết hạn'
  | 'Vắng mặt'
  | 'Lịch sử'
export function matchesShopBookingFilter(item: ShopAppointment, filter: ShopBookingFilter) {
  if (filter === 'Tất cả') return true
  if (filter === 'Lịch sử') return ['Hoàn thành', 'Đã trả thú cưng', 'Đã hủy', 'Đã hết hạn', 'Vắng mặt'].includes(item.status)
  if (filter === 'Đã hoàn thành') return item.status === 'Hoàn thành' || item.status === 'Đã trả thú cưng'
  if (filter === 'Sắp tới') return ['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(item.status)
  return item.status === filter
}
const searchableText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim()
export function filterShopBookings(items: ShopAppointment[], day: string | undefined, filter: ShopBookingFilter, query = '') {
  const terms = searchableText(query).split(' ').filter(Boolean)
  return items.filter(item => {
    if ((day && isoDate(dateParts(item).date) !== day) || !matchesShopBookingFilter(item, filter)) return false
    const text = searchableText([item.id, item.reference, item.customer, item.pet, item.service, item.phone, item.phone?.replace(/\s+/g, '')].filter(Boolean).join(' '))
    return terms.every(term => text.includes(term))
  }).sort((a, b) => (day ? 0 : isoDate(dateParts(a).date).localeCompare(isoDate(dateParts(b).date)))
    || timeMinutes(dateParts(a).time) - timeMinutes(dateParts(b).time)
    || a.id.localeCompare(b.id))
}
export function canTransition(current: ShopAppointment['status'], next: ShopAppointment['status']) {
  return (current === 'Chờ xác nhận' && next === 'Đã xác nhận')
    || (current === 'Đã xác nhận' && next === 'Đã tiếp nhận')
    || (current === 'Đã tiếp nhận' && next === 'Đang thực hiện')
    || (current === 'Đang thực hiện' && next === 'Hoàn thành')
    || (current === 'Hoàn thành' && next === 'Đã trả thú cưng')
    || (next === 'Đã hủy' && !['Hoàn thành', 'Đã trả thú cưng', 'Đã hủy'].includes(current))
}
export function vaccineMissingFields(fields: Record<string, string>) {
  if (fields.vaccineStatus !== 'Đã tiêm') return []
  return Object.entries({ vaccineName: 'Tên vắc-xin', disease: 'Bệnh phòng ngừa', batch: 'Số lô', expiry: 'Hạn dùng', administered: 'Ngày giờ thực hiện', vaccineDoctor: 'Bác sĩ / cơ sở thực hiện' })
    .filter(([key]) => !fields[key]?.trim()).map(([, label]) => label)
}
// Availability is calculated from the local demo schedule, with one appointment per slot.
const activeStatuses = new Set<ShopAppointment['status']>(['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận', 'Đang thực hiện'])
export function availableSlots(day: string, duration: number, items: ShopAppointment[], excludedId: string, opensAt = '08:00', closesAt = '19:00') {
  const busy = items.filter(item => item.id !== excludedId && activeStatuses.has(item.status) && isoDate(dateParts(item).date) === day)
  const slots: string[] = []
  const now = Date.now()
  const openMin = timeMinutes(opensAt)
  let closeMin = timeMinutes(closesAt)
  if (closeMin <= openMin) closeMin += 24 * 60
  for (let start = Math.ceil(openMin / 30) * 30; start + duration <= closeMin; start += 30) {
    if (start >= 24 * 60) break
    const time = minutesTime(start)
    if (Date.parse(`${day}T${time}:00+07:00`) <= now) continue
    if (busy.every(item => start + duration <= timeMinutes(dateParts(item).time) || start >= timeMinutes(endTime(item)))) slots.push(time)
  }
  return slots
}
