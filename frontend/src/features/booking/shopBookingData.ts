import type { Appointment, AppointmentDetails, BookedService } from './bookingTypes'
import { thuHaBooking } from './shopBookingSample'
import { createShopCareHistoryMock } from './shopBookingHistoryMock'

export type ShopAppointment = {
  id: string
  reference?: string
  customer: string
  phone?: string
  pet: string
  breed?: string
  notes?: string
  service: string
  services?: BookedService[]
  price?: number
  duration?: number
  date: string
  status: Appointment['status']
  conversationId?: string
  details?: AppointmentDetails
  weight?: string
  sex?: string
  age?: string
  medical?: boolean
  care?: CareRecord
  health?: HealthDraft
  history?: { date: string; service: string; notes: string }[]
  audit?: { date: string; action: string; by: string }[]
  cancellationReason?: string
  rescheduleReason?: string
}

export type CareRecord = { weight: string; condition: string; performed: string; notes: string }
export type HealthDraft = {
  fields: Record<string, string>
  medicines: Record<string, string>[]
  attachments: { id: string; name: string; data: string; type: string }[]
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
  const historical = historicalBookingSamples()
  return [
    {
      ...historical.thuHa,
      reference: 'PL001-024',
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
      ...historical.chip,
      service: 'Khám sức khỏe & tiêm chủng', price: 450_000, duration: 60, date: `${today} - 11:30`, status: 'Đang thực hiện',
      history: createShopCareHistoryMock(today.split('/').reverse().join('-'), historical.chip.pet, historical.chip.weight),
      notes: 'Tái khám định kỳ và rà soát lịch tiêm. Chủ nuôi chưa cung cấp tiền sử bệnh.',
      details: { health: { weight: '8.2', symptoms: 'Khám sức khỏe định kỳ, kiểm tra tình trạng trước tiêm.' } },
    },
    ...historical.other,
  ]
}

type HistoricalBookingRow = [number: string, pet: string, customer: string, phone: string, breed: string, status: ShopAppointment['status'], time: string, duration: number, price: number, weight: string]

function historicalBookingSamples() {
  const thuHa: HistoricalBookingRow = ['024', 'Bông', 'Nguyễn Thu Hà', '090 123 4567', 'Poodle', 'Chờ xác nhận', '14:00', 90, 350000, '4']
  const chip: HistoricalBookingRow = ['025', 'Chíp', 'Nguyễn Thùy Linh', '091 678 4321', 'Corgi', 'Đang thực hiện', '11:00', 60, 400000, '8,2']
  const rows: HistoricalBookingRow[] = [
    ['023', 'Milo', 'Trần Đức Nam', '093 456 7890', 'Corgi', 'Chờ xác nhận', '15:00', 60, 250000, '10'],
    ['022', 'Cua', 'Lê Mai Chi', '091 234 5678', 'Mèo mướp', 'Đã xác nhận', '13:30', 120, 450000, '3'],
    ['021', 'Bắp', 'Phạm Ngọc Hân', '098 765 4321', 'Phốc sóc', 'Đã xác nhận', '16:00', 90, 350000, '3'],
    ['020', 'Bơ', 'Vũ Minh Tuấn', '097 345 6789', 'Poodle', 'Đang thực hiện', '10:30', 90, 350000, '5'],
    ['019', 'Miu', 'Đỗ Thiên Ngân', '096 234 5678', 'Mèo Anh', 'Đang thực hiện', '10:00', 60, 280000, '4'],
    ['018', 'Đậu', 'Nguyễn Hoài An', '090 345 6789', 'Pug', 'Hoàn thành', '09:00', 60, 250000, '7'],
    ['017', 'Su', 'Trần Bảo Ngọc', '093 567 8901', 'Poodle', 'Hoàn thành', '08:30', 90, 350000, '4'],
    ['016', 'Nâu', 'Lê Khánh Linh', '091 345 6789', 'Corgi', 'Hoàn thành', '08:00', 60, 250000, '9'],
    ['015', 'Kem', 'Bùi Hương', '090 567 8901', 'Poodle', 'Hoàn thành', '08:00', 60, 250000, '3'],
    ['014', 'Gạo', 'Phan Long', '093 345 6789', 'Pug', 'Đã hủy', '14:00', 60, 250000, '6'],
    ['013', 'Sữa', 'Lý Nhi', '098 345 6789', 'Mèo Anh', 'Đã hủy', '16:00', 60, 280000, '4'],
  ]
  const makeAppointment = ([number, pet, customer, phone, breed, status, time, duration, price, weight]: HistoricalBookingRow) => ({
    id: `PL0811-${number}`, pet, customer, phone, breed, status, duration, price, weight,
    date: `08/11/2026 - ${time}`, sex: 'Đực', age: '2 tuổi',
    service: pet === 'Chíp' ? 'Khám sức khỏe & tiêm chủng' : pet === 'Cua' ? 'Chăm sóc toàn diện' : duration === 90 ? 'Tắm & cắt tỉa' : 'Tắm vệ sinh',
    medical: pet === 'Chíp',
    notes: pet === 'Chíp' ? 'Lý do đến: khám định kỳ và rà soát lịch tiêm. Dị ứng / bệnh nền: chủ nuôi chưa cung cấp.' : 'Bé nhạy với tiếng máy sấy. Hãy để bé làm quen từ từ.',
    conversationId: number === '024' ? thuHaBooking.customerConversationId : undefined,
    care: { weight, condition: 'Bình thường', performed: status === 'Đang thực hiện' ? 'Đã tắm, vệ sinh tai và cắt móng. Đang cắt tỉa lông.' : status === 'Hoàn thành' ? 'Đã hoàn tất dịch vụ chăm sóc.' : '', notes: status === 'Đang thực hiện' ? 'Đã làm quen máy sấy; thao tác nhẹ nhàng.' : '' },
    history: createShopCareHistoryMock('2026-11-08', pet, weight),
  } satisfies ShopAppointment)
  return { thuHa: makeAppointment(thuHa), chip: makeAppointment(chip), other: rows.map(makeAppointment) }
}
