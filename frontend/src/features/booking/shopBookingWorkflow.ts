import type { DayHours } from '../profile/shop/shopRegistration'
import type { Appointment, AppointmentDetails } from './bookingTypes'
import { shopToday } from './shopBookingData'
import type { ShopAppointment } from './shopBookingData'
import { getShopHours, readPublishedShop, readShopServices } from '../profile/shop/shopProfileData'
import { isHealthAppointment as classifyHealthAppointment, vaccineMissingFields } from './shopBookingLogic'
import { createShopAppointment, readShopAppointments, updateShopAppointment } from './shopBookingStore'

const timeZone = 'Asia/Ho_Chi_Minh'
export const money = new Intl.NumberFormat('vi-VN')
export type Slot = { day: string; time: string }
export type AppointmentAction =
  | { type: 'confirm' | 'receive' | 'start' | 'complete_return' }
  | { type: 'finish'; patch?: Partial<ShopAppointment> }
  | { type: 'cancel'; details: NonNullable<AppointmentDetails['cancellation']> }
  | { type: 'move'; slot: Slot; reason?: string }

export const displayDay = (value: string) => value.split('-').reverse().join('/')
export const currentDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date())
export const formatSlot = ({ day, time }: Slot) => `${displayDay(day)} - ${time}`
export { readShopAppointments as readOwnerAppointments }

export function isHealthAppointment(item: ShopAppointment) {
  return Boolean(item.medical) || classifyHealthAppointment({ ...item, medical: undefined })
}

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

export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export function weekday(day: string) {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
}

export function slotAvailable(slot: Slot, duration: number, items: ShopAppointment[], ignoreId?: string, hoursForDay?: DayHours[]) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slot.day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.time)) return false
  const date = new Date(`${slot.day}T${slot.time}:00+07:00`)
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) return false
  const hours = hoursForDay?.length ? hoursForDay.find(({ isoDay }) => isoDay === weekday(slot.day) + 1) : getShopHours(readPublishedShop(), weekday(slot.day))
  if (!hours) return false
  const start = timeMinutes(slot.time)
  const end = start + duration
  if (start < timeMinutes(hours.opensAt) || end > timeMinutes(hours.closesAt)) return false
  return !items.some((item) => {
    if (item.id === ignoreId || !['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận', 'Đang thực hiện'].includes(item.status)) return false
    const booked = appointmentSlot(item.date)
    if (booked?.day !== slot.day) return false
    const bookedStart = timeMinutes(booked.time)
    return start < bookedStart + appointmentDuration(item) && end > bookedStart
  })
}

export function availableSlots(day: string, appointment: ShopAppointment, items: ShopAppointment[], hoursForDay?: DayHours[]) {
  const hours = hoursForDay?.length ? hoursForDay.find(({ isoDay }) => isoDay === weekday(day) + 1) : getShopHours(readPublishedShop(), weekday(day))
  if (!hours) return []
  const duration = appointmentDuration(appointment)
  const slots: Slot[] = []
  for (let start = timeMinutes(hours.opensAt); start + duration <= timeMinutes(hours.closesAt); start += 30) {
    const slot = { day, time: formatTime(start) }
    if (formatSlot(slot) !== appointment.date && slotAvailable(slot, duration, items, appointment.id, hoursForDay)) slots.push(slot)
  }
  return slots
}

export function createOwnerAppointment(input: Omit<ShopAppointment, 'id' | 'status' | 'date' | 'details'>, slot: Slot) {
  if (!slotAvailable(slot, input.duration ?? durationForService(input.service), readShopAppointments())) throw new Error('Khung giờ không còn trống hoặc nằm ngoài giờ hoạt động.')
  const id = `PL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  createShopAppointment({ ...input, id, date: formatSlot(slot), status: 'Đã xác nhận' })
  return id
}

const transitions = {
  confirm: { from: ['Chờ xác nhận'], to: 'Đã xác nhận', label: 'Xác nhận lịch hẹn' },
  receive: { from: ['Đã xác nhận'], to: 'Đã tiếp nhận', label: 'Tiếp nhận thú cưng' },
  start: { from: ['Đã xác nhận', 'Đã tiếp nhận'], to: 'Đang thực hiện', label: 'Bắt đầu dịch vụ' },
  finish: { from: ['Đang thực hiện'], to: 'Hoàn thành', label: 'Hoàn tất dịch vụ' },
  complete_return: { from: ['Hoàn thành'], to: 'Đã trả thú cưng', label: 'Đã trả thú cưng' },
  cancel: { from: ['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận', 'Đang thực hiện'], to: 'Đã hủy', label: 'Hủy lịch hẹn' },
} satisfies Record<string, { from: Appointment['status'][]; to: Appointment['status']; label: string }>

export function hasFinalRecord(item: ShopAppointment) {
  if (!isHealthAppointment(item)) return Boolean(item.care?.performed.trim())
  const fields = item.health?.fields
  return Boolean(fields && (fields.exam?.trim() || fields.diagnosis?.trim()) && !vaccineMissingFields(fields).length)
}

export function saveOwnerAppointment(id: string, action: AppointmentAction) {
  const items = readShopAppointments()
  const item = items.find(appointment => appointment.id === id)
  if (!item) throw new Error('Không tìm thấy lịch hẹn.')
  if (action.type === 'move') {
    if (!['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(item.status)) throw new Error('Lịch hẹn này không còn cho phép đổi giờ.')
    if (!slotAvailable(action.slot, appointmentDuration(item), items, item.id)) throw new Error('Khung giờ đã có lịch khác hoặc đã qua.')
    updateShopAppointment(id, { date: formatSlot(action.slot) }, 'Đổi lịch hẹn')
    return
  }
  const next = transitions[action.type]
  const allowed: readonly Appointment['status'][] = next.from
  if (!allowed.includes(item.status)) throw new Error('Trạng thái lịch hẹn đã thay đổi. Vui lòng cập nhật lại danh sách.')
  if (action.type === 'finish' && !hasFinalRecord(item)) throw new Error('Cần lưu kết quả chăm sóc hoặc khám trước khi hoàn tất.')
  const patch: Partial<ShopAppointment> = { status: next.to }
  if (action.type === 'cancel') {
    patch.details = { ...item.details, cancellation: action.details }
    patch.cancellationReason = [action.details.reason, action.details.message].filter(Boolean).join(' · ')
  }
  updateShopAppointment(id, patch, next.label)
}

export function bookingSummary(items: ShopAppointment[]) {
  return [
    { label: 'Lịch hẹn hôm nay', value: items.filter(({ date }) => date.startsWith(shopToday())).length },
    { label: 'Chờ xác nhận', value: items.filter(({ status }) => status === 'Chờ xác nhận').length },
    { label: 'Đã tiếp nhận', value: items.filter(({ status }) => status === 'Đã tiếp nhận').length },
    { label: 'Đang thực hiện', value: items.filter(({ status }) => status === 'Đang thực hiện').length },
    { label: 'Đã hoàn thành', value: items.filter(({ status }) => status === 'Hoàn thành' || status === 'Đã trả thú cưng').length },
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
