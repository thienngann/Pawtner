import type { Appointment, AppointmentDetails, CareRecord, HealthVisit } from './bookingTypes'
import { readScheduledAppointments, updateScheduledAppointment } from './scheduledAppointments'
import type { ScheduledAppointment } from './scheduledAppointments'
import { shopBookingSamples, shopToday } from './shopBookingData'
import type { ShopAppointment } from './shopBookingData'
import { getShopHours, readPublishedShop, readShopServices } from '../profile/shop/shopProfileData'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'

const createdKey = 'pawtner-shop-booking-created'
const changesKey = 'pawtner-shop-booking-updates'
const shopId = 'petlovers'
const timeZone = 'Asia/Ho_Chi_Minh'
export const money = new Intl.NumberFormat('vi-VN')
export type Slot = { day: string; time: string }
export type AppointmentAction =
  | { type: 'confirm' | 'start' | 'finish' }
  | { type: 'cancel'; details: NonNullable<AppointmentDetails['cancellation']> }
  | { type: 'move'; slot: Slot }
  | { type: 'care'; value: CareRecord }
  | { type: 'health'; value: HealthVisit }

function readLocal<T>(key: string, fallback: T): T {
  try {
    const text = localStorage.getItem(key)
    return text === null ? fallback : JSON.parse(text) as T
  } catch {
    return fallback
  }
}

export const displayDay = (value: string) => value.split('-').reverse().join('/')
export const currentDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date())
export const formatSlot = ({ day, time }: Slot) => `${displayDay(day)} - ${time}`
export const isHealthAppointment = (item: ShopAppointment) => /kham|tiem|suc khoe/.test(normalizeSearch(item.service))

export function appointmentSlot(date: string): Slot | undefined {
  const day = date.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  const time = date.match(/\b([01]\d|2[0-3]):[0-5]\d\b/)
  if (!day || !time) return
  return { day: `${day[3]}-${day[2]}-${day[1]}`, time: time[0] }
}

const timeMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
export const formatTime = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
export const durationForService = (service: string) => parseInt(readShopServices().find(({ name }) => name === service)?.duration ?? '', 10) || 60
export const appointmentDuration = (item: ShopAppointment) => item.duration ?? durationForService(item.service)

function fromScheduled(record: ScheduledAppointment): ShopAppointment {
  const slot = appointmentSlot(record.date)
  return {
    id: record.id, customer: record.customer, phone: record.phone, pet: record.pet,
    service: record.service, price: record.servicePrice ?? undefined, duration: record.duration,
    notes: record.notes, date: slot ? formatSlot(slot) : record.date,
    status: record.status, details: record.ownerDetails,
  }
}

export function readOwnerAppointments() {
  const created = readLocal<ShopAppointment[]>(createdKey, [])
  const changes = readLocal<Record<string, ShopAppointment>>(changesKey, {})
  return [
    ...readScheduledAppointments().filter((item) => item.shopId === shopId).map(fromScheduled),
    ...[...(Array.isArray(created) ? created : []), ...shopBookingSamples()].map((item) => changes?.[item.id] ?? item),
  ]
}

export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export function weekday(day: string) {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
}

export function slotAvailable(slot: Slot, duration: number, items: ShopAppointment[], ignoreId?: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slot.day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.time)) return false
  const date = new Date(`${slot.day}T${slot.time}:00+07:00`)
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) return false
  const hours = getShopHours(readPublishedShop(), weekday(slot.day))
  const start = timeMinutes(slot.time)
  const end = start + duration
  if (start < timeMinutes(hours.opensAt) || end > timeMinutes(hours.closesAt)) return false
  return !items.some((item) => {
    if (item.id === ignoreId || item.status === 'Đã hủy' || item.status === 'Hoàn thành') return false
    const booked = appointmentSlot(item.date)
    if (booked?.day !== slot.day) return false
    const bookedStart = timeMinutes(booked.time)
    return start < bookedStart + appointmentDuration(item) && end > bookedStart
  })
}

export function availableSlots(day: string, appointment: ShopAppointment, items: ShopAppointment[]) {
  const hours = getShopHours(readPublishedShop(), weekday(day))
  const duration = appointmentDuration(appointment)
  const slots: Slot[] = []
  for (let start = timeMinutes(hours.opensAt); start + duration <= timeMinutes(hours.closesAt); start += 30) {
    const slot = { day, time: formatTime(start) }
    if (formatSlot(slot) !== appointment.date && slotAvailable(slot, duration, items, appointment.id)) slots.push(slot)
  }
  return slots
}

export function createOwnerAppointment(input: Omit<ShopAppointment, 'id' | 'status' | 'date' | 'details'>, slot: Slot) {
  if (!slotAvailable(slot, input.duration ?? durationForService(input.service), readOwnerAppointments())) throw new Error('Khung giờ không còn trống hoặc nằm ngoài giờ hoạt động.')
  const id = `PL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const records = readLocal<ShopAppointment[]>(createdKey, [])
  localStorage.setItem(createdKey, JSON.stringify([{ ...input, id, date: formatSlot(slot), status: 'Đã xác nhận' }, ...(Array.isArray(records) ? records : [])]))
  return id
}

const transitions = {
  confirm: { from: ['Chờ xác nhận'], to: 'Đã xác nhận', label: 'Xác nhận lịch hẹn' },
  start: { from: ['Đã xác nhận'], to: 'Đang thực hiện', label: 'Bắt đầu dịch vụ' },
  finish: { from: ['Đang thực hiện'], to: 'Hoàn thành', label: 'Hoàn tất dịch vụ' },
  cancel: { from: ['Chờ xác nhận', 'Đã xác nhận', 'Đang thực hiện'], to: 'Đã hủy', label: 'Hủy lịch hẹn' },
} satisfies Record<string, { from: Appointment['status'][]; to: Appointment['status']; label: string }>

export function hasFinalRecord(item: ShopAppointment) {
  return isHealthAppointment(item) ? Boolean(item.details?.health?.findings?.trim() || item.details?.health?.diagnosis?.trim()) : Boolean(item.details?.care?.work.trim())
}

function reviseAppointment(item: ShopAppointment, action: AppointmentAction, items: ShopAppointment[]): ShopAppointment {
  const details: AppointmentDetails = { ...item.details }
  let before: string | undefined
  let after: string | undefined
  let label: string
  let status = item.status
  let date = item.date
  if (action.type === 'move') {
    if (item.status !== 'Chờ xác nhận' && item.status !== 'Đã xác nhận') throw new Error('Lịch hẹn này không còn cho phép đổi giờ.')
    if (!slotAvailable(action.slot, appointmentDuration(item), items, item.id)) throw new Error('Khung giờ đã có lịch khác hoặc đã qua.')
    label = 'Đổi lịch hẹn'
    before = item.date
    after = date = formatSlot(action.slot)
  } else if (action.type === 'care' || action.type === 'health') {
    if (item.status !== 'Đang thực hiện') throw new Error('Chỉ có thể cập nhật hồ sơ khi dịch vụ đang thực hiện.')
    if (action.type === 'care') {
      label = 'Cập nhật hồ sơ chăm sóc'
      details.care = action.value
    } else {
      label = 'Lưu hồ sơ sức khỏe'
      details.health = action.value
    }
  } else {
    const next = transitions[action.type]
    const allowed: readonly Appointment['status'][] = next.from
    if (!allowed.includes(item.status)) throw new Error('Trạng thái lịch hẹn đã thay đổi. Vui lòng cập nhật lại danh sách.')
    if (action.type === 'finish' && !hasFinalRecord(item)) throw new Error('Cần lưu kết quả chăm sóc hoặc khám trước khi hoàn tất.')
    label = next.label
    before = status
    after = status = next.to
    if (action.type === 'cancel') details.cancellation = action.details
  }
  details.history = [{ label, before, after, at: new Date().toISOString() }, ...(item.details?.history ?? [])]
  return { ...item, details, status, date }
}

export function saveOwnerAppointment(id: string, action: AppointmentAction) {
  const items = readOwnerAppointments()
  const appointment = items.find((item) => item.id === id)
  if (!appointment) throw new Error('Không tìm thấy lịch hẹn.')
  if (readScheduledAppointments().some((item) => item.id === id && item.shopId === shopId)) {
    updateScheduledAppointment(id, (current) => {
      const next = reviseAppointment(fromScheduled(current), action, items)
      const slot = appointmentSlot(next.date)
      return { ...current, status: next.status, ownerDetails: next.details, date: slot ? `${slot.time} • ${displayDay(slot.day)}` : current.date }
    })
  } else {
    const next = reviseAppointment(appointment, action, items)
    localStorage.setItem(changesKey, JSON.stringify({ ...readLocal<Record<string, ShopAppointment>>(changesKey, {}), [id]: next }))
  }
}

export function bookingSummary(items: ShopAppointment[]) {
  return [
    { label: 'Lịch hẹn hôm nay', value: items.filter(({ date }) => date.startsWith(shopToday())).length },
    { label: 'Chờ xác nhận', value: items.filter(({ status }) => status === 'Chờ xác nhận').length },
    { label: 'Đang thực hiện', value: items.filter(({ status }) => status === 'Đang thực hiện').length },
    { label: 'Đã hoàn thành', value: items.filter(({ status }) => status === 'Hoàn thành').length },
  ]
}
export function exportOwnerAppointments(items: ShopAppointment[]) {
  const cell = (value: string | number) => {
    const text = String(value)
    const safeText = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text
    return '"' + safeText.replaceAll('"', '""') + '"'
  }
  const rows = [
    ['Mã lịch hẹn', 'Ngày giờ', 'Thú cưng', 'Khách hàng', 'Dịch vụ', 'Giá', 'Trạng thái'],
    ...items.map((item) => [item.reference ?? item.id, item.date, item.pet, item.customer, item.service, item.price ?? '', item.status]),
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'lich-hen-pawtner.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}


