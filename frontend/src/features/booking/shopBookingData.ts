import type { Appointment } from './bookingTypes'
import { thuHaBooking } from './shopBookingSample'

export type ShopAppointment = {
  id: string
  reference?: string
  customer: string
  pet: string
  service: string
  price?: number
  date: string
  status: Appointment['status'] | 'Đang thực hiện'
  conversationId?: string
}

export const shopToday = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())

const sampleRows = [
  ['Milo', 'Phạm An', 'Chờ xác nhận'],
  ['Sữa', 'Lê Minh', 'Đã xác nhận'],
  ['Mít', 'Trần Linh', 'Đã xác nhận'],
  ['Cún', 'Vũ Hoàng', 'Đã xác nhận'],
  ['Bắp', 'Ngô Mai', 'Đang thực hiện'],
  ['Nâu', 'Đỗ Thảo', 'Đang thực hiện'],
  ['Kem', 'Bùi Hương', 'Đang thực hiện'],
  ['Bơ', 'Lý Nhi', 'Hoàn thành'],
  ['Đậu', 'Hồ Phúc', 'Hoàn thành'],
  ['Gạo', 'Phan Long', 'Hoàn thành'],
  ['Su', 'Võ Vy', 'Hoàn thành'],
] as const

export function shopBookingSamples(): ShopAppointment[] {
  const today = shopToday()
  return [
    {
      id: thuHaBooking.id, reference: 'PL001-024', customer: 'Nguyễn Hà', pet: 'Bông',
      service: thuHaBooking.service, price: 350_000, date: '08/11/2026 - 12:00',
      status: thuHaBooking.status, conversationId: thuHaBooking.customerConversationId,
    },
    {
      id: 'PL001-023', customer: 'Trần Thị Bích', pet: 'Mèo Xám',
      service: 'Tắm & cắt tỉa', price: 300_000, date: '07/11/2026 - 15:30', status: 'Đã xác nhận',
    },
    ...sampleRows.map(([pet, customer, status], index) => ({
      id: `PL001-${String(22 - index).padStart(3, '0')}`, pet, customer, status,
      service: 'Tắm & cắt tỉa', price: 300_000,
      date: `${today} - ${String(8 + index).padStart(2, '0')}:00`,
    })),
  ]
}
