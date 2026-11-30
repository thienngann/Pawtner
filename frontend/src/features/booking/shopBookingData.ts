import type { Appointment, AppointmentDetails } from './bookingTypes'
import { thuHaBooking } from './shopBookingSample'

export type ShopAppointment = {
  id: string
  reference?: string
  customer: string
  phone?: string
  pet: string
  breed?: string
  notes?: string
  service: string
  price?: number
  duration?: number
  date: string
  status: Appointment['status']
  conversationId?: string
  details?: AppointmentDetails
}

export const shopToday = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())

const sampleRows = [
  ['Milo', 'Phạm An', 'Chờ xác nhận'],
  ['Sữa', 'Lê Minh', 'Đã xác nhận'],
  ['Mít', 'Trần Linh', 'Đã xác nhận'],
  ['Cua', 'Lê Mai Chi', 'Đã xác nhận'],
  ['Bắp', 'Phạm Ngọc Hân', 'Đã xác nhận'],
  ['Nâu', 'Đỗ Thảo', 'Đang thực hiện'],
  ['Kem', 'Bùi Hương', 'Đang thực hiện'],
  ['Bơ', 'Vũ Minh Tuấn', 'Đang thực hiện'],
  ['Đậu', 'Hồ Phúc', 'Hoàn thành'],
  ['Gạo', 'Phan Long', 'Hoàn thành'],
  ['Su', 'Võ Vy', 'Hoàn thành'],
  ['Miu', 'Đỗ Thiên Ngân', 'Đang thực hiện'],
  ['Hạt Dẻ', 'Lê Thu', 'Đã hủy'],
] as const

const customerChats: Record<string, string> = {
  Cua: 'customer-mai-chi', Bắp: 'customer-ngoc-han', Bơ: 'customer-minh-tuan', Miu: 'customer-thien-ngan',
}

export function shopBookingSamples(): ShopAppointment[] {
  const today = shopToday()
  return [
    {
      id: thuHaBooking.id, reference: 'PL001-024', customer: 'Nguyễn Thu Hà', pet: 'Bông', phone: '090 123 4567', breed: 'Poodle · 4 kg',
      service: thuHaBooking.service, price: 350_000, duration: 90, date: '08/11/2026 - 14:00',
      notes: 'Bé hơi nhát nước, vui lòng làm quen với bé trước khi tắm.',
      status: thuHaBooking.status, conversationId: thuHaBooking.customerConversationId,
    },
    {
      id: 'PL001-023', customer: 'Trần Thị Bích', pet: 'Mèo Xám',
      service: 'Tắm & cắt tỉa', price: 300_000, date: '07/11/2026 - 15:30', status: 'Đã xác nhận',
    },
    ...sampleRows.map(([pet, customer, status], index) => ({
      id: `PL001-${String(22 - index).padStart(3, '0')}`, pet, customer, status,
      service: pet === 'Milo' || pet === 'Miu' ? 'Tắm vệ sinh' : 'Tắm & cắt tỉa', price: 300_000, duration: 60,
      breed: pet === 'Miu' ? 'Mèo Anh · 4 kg' : undefined,
      notes: pet === 'Bơ' ? 'Bé nhạy với tiếng máy sấy. Hãy để bé làm quen từ từ.' : undefined,
      conversationId: customerChats[pet],
      date: `${today} - ${String(8 + index).padStart(2, '0')}:00`,
    })),
    {
      id: 'PL0811-025', customer: 'Nguyễn Thùy Linh', pet: 'Chíp', breed: 'Corgi · 8,2 kg',
      service: 'Khám sức khỏe & tiêm chủng', price: 450_000, duration: 60, date: `${today} - 11:30`, status: 'Đang thực hiện',
      notes: 'Tái khám định kỳ và rà soát lịch tiêm. Chủ nuôi chưa cung cấp tiền sử bệnh.',
      details: { health: { weight: '8.2', symptoms: 'Khám sức khỏe định kỳ, kiểm tra tình trạng trước tiêm.' } },
    },
  ]
}
