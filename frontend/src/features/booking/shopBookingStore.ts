import { readScheduledAppointments } from './scheduledAppointments'
import { shopBookingSamples, shopToday, type ShopAppointment } from './shopBookingData'
import { canTransition, isoDate } from './shopBookingLogic'
import { createShopBookingMocks } from './shopBookingMock'

const changesKey = 'pawtner-shop-booking-updates'
const createdKey = 'pawtner-shop-booking-created'
function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
export function readShopAppointments(): ShopAppointment[] {
  const created = read<ShopAppointment[]>(createdKey, [])
  const scheduled: ShopAppointment[] = readScheduledAppointments().filter(item => item.shopId === 'petlovers').map(item => {
    const [time, date] = item.date.split(' • ')
    return { ...item, date: date ? `${date} - ${time}` : item.date, price: item.servicePrice ?? undefined }
  })
  const changes = read<Record<string, Partial<ShopAppointment>>>(changesKey, {})
  const unique = new Map([...shopBookingSamples(), ...createShopBookingMocks(isoDate(shopToday())), ...scheduled, ...(Array.isArray(created) ? created : [])].map(item => [item.id, item]))
  return [...unique.values()].map(item => {
    const patch = changes[item.id] ?? {}
    // A cancellation made by the customer must not be overwritten by a stale shop update.
    return { ...item, ...patch, ...(item.status === 'Đã hủy' ? { status: item.status } : {}) }
  })
}
export function updateShopAppointment(id: string, patch: Partial<ShopAppointment>, action: string) {
  const current = readShopAppointments().find(item => item.id === id)
  if (!current) throw new Error('Không tìm thấy lịch hẹn.')
  if (patch.status ? !canTransition(current.status, patch.status) : ['Hoàn thành', 'Đã hủy'].includes(current.status)) throw new Error('Trạng thái lịch hẹn không cho phép cập nhật.')
  if (patch.date && !['Chờ xác nhận', 'Đã xác nhận'].includes(current.status)) throw new Error('Chỉ có thể đổi lịch trước khi bắt đầu dịch vụ.')
  if ((patch.care || patch.health) && current.status !== 'Đang thực hiện') throw new Error('Chỉ có thể cập nhật hồ sơ khi dịch vụ đang thực hiện.')
  const changes = read<Record<string, Partial<ShopAppointment>>>(changesKey, {})
  const date = new Date().toISOString()
  changes[id] = { ...changes[id], ...patch, audit: [{ date, action, by: 'Chủ cửa hàng' }, ...(current.audit ?? [])] }
  localStorage.setItem(changesKey, JSON.stringify(changes))
}
export function createShopAppointment(item: ShopAppointment) {
  const created = read<ShopAppointment[]>(createdKey, [])
  localStorage.setItem(createdKey, JSON.stringify([item, ...(Array.isArray(created) ? created : [])]))
}
