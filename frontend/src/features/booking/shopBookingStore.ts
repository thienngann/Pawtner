import { readScheduledAppointments, updateScheduledAppointment } from './scheduledAppointments'
import type { ShopAppointment } from './shopBookingData'
import { canEditShopRecord, canTransition, dateParts } from './shopBookingLogic'
import { notifyAppointmentsChanged } from './appointmentEvents'

const changesKey = 'pawtner-shop-booking-updates'
const createdKey = 'pawtner-shop-booking-created'
const terminalStatuses = new Set<ShopAppointment['status']>(['Hoàn thành', 'Đã trả thú cưng', 'Đã hủy'])
const rescheduleAllowedStatuses = new Set<ShopAppointment['status']>(['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'])

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}

function readProfile(item: ShopAppointment): ShopAppointment {
  const { care, health, history, cancellation } = item.details ?? {}
  const legacyCare = history?.find(entry => entry.label === 'Cập nhật hồ sơ chăm sóc')
  const savedCare = item.audit?.find(entry => entry.action.startsWith('Đã lưu cập nhật hồ sơ') || entry.action.startsWith('Đã hoàn thành dịch vụ'))
  const useLegacyCare = care && legacyCare && (!savedCare || legacyCare.at > savedCare.date)
  const convertedCare = care && { weight: care.weight, condition: care.condition, performed: care.work, notes: care.notes }
  return {
    ...item,
    weight: useLegacyCare ? care.weight : item.weight,
    care: useLegacyCare ? convertedCare : item.care ?? convertedCare,
    health: item.health ?? (health && {
      fields: {
        weight: health.weight ?? item.weight ?? '', temperature: health.temperature ?? '',
        heartRate: health.heartRate ?? '', breathingRate: health.breathingRate ?? '',
        symptoms: health.symptoms ?? '', exam: health.findings ?? '', diagnosis: health.diagnosis ?? '',
        vaccineName: health.vaccine ?? '', dose: health.vaccineDose ?? '',
        vaccineRecordDate: health.vaccineDate ?? '',
        reaction: health.vaccineNotes ?? '', followupDate: health.followUp ?? '',
        followupPurpose: health.followUpNotes ?? '', homeCare: health.instructions ?? '',
        documentDescription: health.documentNotes ?? '',
      },
      medicines: [health.medication ? { name: health.medication } : {}],
      attachments: health.attachment ? [{ id: 'legacy', name: health.attachment.name, data: health.attachment.url, type: '' }] : [],
    }),
    audit: item.audit ?? history?.map(({ at, label }) => ({ date: at, action: label, by: 'Chủ cửa hàng' })),
    cancellationReason: item.cancellationReason ?? (cancellation && [cancellation.reason, cancellation.message].filter(Boolean).join(' · ')),
  }
}

export function readShopAppointments(): ShopAppointment[] {
  const created = read<ShopAppointment[]>(createdKey, [])
  const changes = read<Record<string, Partial<ShopAppointment>>>(changesKey, {})
  const scheduled: ShopAppointment[] = readScheduledAppointments().filter(item => item.shopId === 'petlovers').map(item => {
    const [time, date] = item.date.split(' • ')
    return readProfile({
      id: item.id, customer: item.customer, phone: item.phone, pet: item.pet, notes: item.notes,
      service: item.service, services: item.services, price: item.servicePrice ?? undefined, duration: item.duration,
      date: date ? `${date} - ${time}` : item.date, status: item.status, details: item.ownerDetails,
      ...((item.shopUpdate ?? changes[item.id]) ?? {}),
      ...(item.status === 'Đã hủy' ? { status: item.status } : {}),
    })
  })
  const items = [...(Array.isArray(created) ? created : [])].map(item => {
    const patch = changes[item.id] ?? {}
    return readProfile({ ...item, ...patch, ...(item.status === 'Đã hủy' ? { status: item.status } : {}) })
  })
  return [...new Map([...items, ...scheduled].map(item => [item.id, item])).values()]
}

export function updateShopAppointment(id: string, patch: Partial<ShopAppointment>, action: string) {
  const current = readShopAppointments().find(item => item.id === id)
  if (!current) throw new Error('Không tìm thấy lịch hẹn.')
  if (patch.status ? !canTransition(current.status, patch.status) : terminalStatuses.has(current.status)) {
    throw new Error('Trạng thái lịch hẹn không cho phép cập nhật.')
  }
  if (patch.date && !rescheduleAllowedStatuses.has(current.status)) {
    throw new Error('Chỉ có thể đổi lịch trước khi bắt đầu dịch vụ.')
  }
  if ((patch.care || patch.health) && !canEditShopRecord(current)) {
    throw new Error('Chỉ có thể cập nhật hồ sơ khi dịch vụ đang thực hiện.')
  }
  const changes = read<Record<string, Partial<ShopAppointment>>>(changesKey, {})
  const date = new Date().toISOString()
  const update = { ...patch, audit: [{ date, action, by: 'Chủ cửa hàng' }, ...(current.audit ?? [])] }
  if (readScheduledAppointments().some(item => item.id === id && item.shopId === 'petlovers')) {
    const next = { ...current, ...update }
    const slot = dateParts(next)
    updateScheduledAppointment(id, item => ({
      ...item,
      status: next.status,
      date: `${slot.time} • ${slot.date}`,
      service: next.service,
      servicePrice: next.price,
      duration: next.duration,
      ownerDetails: patch.cancellationReason && !patch.details?.cancellation
        ? { ...next.details, cancellation: { reason: patch.cancellationReason } }
        : next.details,
      shopUpdate: { ...(item.shopUpdate ?? changes[id]), ...update },
    }))
    return
  }
  changes[id] = { ...changes[id], ...update }
  localStorage.setItem(changesKey, JSON.stringify(changes))
  notifyAppointmentsChanged()
}

export function createShopAppointment(item: ShopAppointment) {
  const created = read<ShopAppointment[]>(createdKey, [])
  localStorage.setItem(createdKey, JSON.stringify([item, ...(Array.isArray(created) ? created : [])]))
  notifyAppointmentsChanged()
}
