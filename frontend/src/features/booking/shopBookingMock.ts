import type { ShopAppointment } from './shopBookingData'
import { addDays, displayDate, minutesTime } from './shopBookingLogic.ts'
import { createShopCareHistoryMock } from './shopBookingHistoryMock.ts'

const pets = [
  ['Bông', 'Poodle', '4,2'], ['Milo', 'Corgi', '10'], ['Miu', 'Mèo Anh', '4'],
  ['Bắp', 'Phốc sóc', '3,5'], ['Chíp', 'Corgi', '8,2'], ['Đậu', 'Pug', '7'],
  ['Su', 'Poodle', '4,5'], ['Nâu', 'Shiba', '9'], ['Kem', 'Mèo Ba Tư', '3,8'],
  ['Gạo', 'Golden', '22'], ['Sữa', 'Mèo Anh', '4,3'], ['Bơ', 'Poodle', '5'],
  ['Cua', 'Mèo mướp', '3,2'], ['Mít', 'Corgi', '11'], ['Đốm', 'Beagle', '9,5'],
  ['Mochi', 'Samoyed', '18'], ['Cookie', 'Poodle', '3'], ['Lucky', 'Golden', '24'],
  ['Tôm', 'Mèo ta', '4,1'], ['Bánh Bao', 'Pug', '8'], ['Việt Việt', 'Corgi', '11,2'],
  ['Bí', 'Phốc sóc', '2,8'], ['Cốm', 'Mèo Anh', '4,8'], ['Sunny', 'Shiba', '10,5'],
] as const
const customers = [
  'Nguyễn Thu Hà', 'Trần Đức Nam', 'Vũ Minh Tuấn', 'Đỗ Thiên Ngân', 'Nguyễn Thùy Linh', 'Lê Mai Chi',
  'Phạm Ngọc Hân', 'Nguyễn Hoài An', 'Trần Bảo Ngọc', 'Lê Khánh Linh', 'Bùi Hương', 'Phan Long',
  'Lý Nhi', 'Đặng Minh Khang', 'Hoàng Thanh Trúc', 'Võ Gia Bảo', 'Trương Ngọc Mai', 'Huỳnh Anh Thư',
  'Ngô Tuấn Kiệt', 'Đinh Minh Châu', 'Dương Hải Yến', 'Phạm Quốc Huy', 'Lê Phương Anh', 'Nguyễn Đức Duy',
]
const services = [
  { name: 'Tắm & cắt tỉa', duration: 90, price: 350000 },
  { name: 'Tắm vệ sinh', duration: 60, price: 250000 },
  { name: 'Khám sức khỏe & tiêm chủng', duration: 60, price: 400000, medical: true },
  { name: 'Vệ sinh tai & móng', duration: 30, price: 100000 },
  { name: 'Chăm sóc toàn diện', duration: 120, price: 450000 },
  { name: 'Tắm dưỡng lông', duration: 75, price: 320000 },
]
const notes = [
  'Bé nhạy với tiếng máy sấy, vui lòng cho bé làm quen từ từ.',
  'Chủ nuôi muốn giữ kiểu lông hiện tại, chỉ tỉa gọn phần chân.',
  'Bé hơi lo lắng khi gặp người lạ. Vui lòng thao tác nhẹ nhàng.',
  'Chủ nuôi sẽ đến đón sau khi nhận thông báo hoàn tất.',
]

function sampleStatus(offset: number, index: number): ShopAppointment['status'] {
  if (offset < 0) return index % 5 === 0 ? 'Đã hủy' : 'Hoàn thành'
  if (offset > 0) return index % 3 === 0 ? 'Chờ xác nhận' : 'Đã xác nhận'
  if (index < 12) return 'Chờ xác nhận'
  if (index < 24) return 'Đã xác nhận'
  if (index < 30) return 'Đang thực hiện'
  return index < 38 ? 'Hoàn thành' : 'Đã hủy'
}

// IDs are derived from the actual appointment day, so refreshing never duplicates a sample
// and saved changes in shopBookingStore continue to apply to the same appointment.
export function createShopBookingMocks(today: string): ShopAppointment[] {
  return [{ offset: -1, count: 12 }, { offset: 0, count: 40 }, { offset: 1, count: 24 }, { offset: 2, count: 12 }, { offset: 3, count: 12 }].flatMap(({ offset, count }) => {
    const day = addDays(today, offset)
    const daySeed = Number(day.replaceAll('-', ''))
    return Array.from({ length: count }, (_, index): ShopAppointment => {
      const [pet, breed, weight] = pets[index % pets.length]
      const service = services[index % services.length]
      const status = sampleStatus(offset, index)
      const hasResults = status === 'Đang thực hiện' || status === 'Hoàn thành'
      const number = String(index + 1).padStart(3, '0')
      return {
        id: `MOCK-${day.replaceAll('-', '')}-${number}`,
        reference: `PL${day.slice(8)}${day.slice(5, 7)}-${number}`,
        customer: customers[index % customers.length],
        phone: `090 200 ${String(1000 + (daySeed + index * 37) % 9000)}`,
        pet, breed, weight, sex: index % 2 ? 'Cái' : 'Đực', age: `${1 + index % 5} tuổi`,
        service: service.name, duration: service.duration, price: service.price, medical: Boolean(service.medical),
        date: `${displayDate(day)} - ${minutesTime(8 * 60 + index % 16 * 30)}`,
        status,
        notes: service.medical ? 'Khám định kỳ và kiểm tra thông tin tiêm chủng theo hồ sơ chủ nuôi cung cấp.' : notes[index % notes.length],
        care: {
          weight, condition: hasResults ? 'Đã tiếp nhận và ghi nhận tình trạng của bé.' : '',
          performed: hasResults ? service.medical ? 'Đã tiếp nhận hồ sơ cho lần khám này.' : status === 'Hoàn thành' ? 'Đã hoàn tất dịch vụ, vệ sinh và bàn giao bé cho chủ nuôi.' : 'Đã tắm, vệ sinh tai; đang tiếp tục các bước chăm sóc.' : '',
          notes: hasResults ? 'Bé hợp tác tốt. Đã ghi nhận lưu ý của chủ nuôi.' : '',
        },
        ...(service.medical ? { health: { fields: { weight, vaccineStatus: 'Chưa thực hiện', symptoms: 'Khám sức khỏe định kỳ theo lịch hẹn.', ...(hasResults ? { exam: 'Đã ghi nhận thông tin ban đầu từ chủ nuôi.', doctor: 'BS. Nguyễn Minh Anh' } : {}) }, medicines: [{}], attachments: [] } } : {}),
        history: createShopCareHistoryMock(day, pet, weight),
        ...(status === 'Đã hủy' ? { cancellationReason: index % 2 ? 'Theo yêu cầu của khách · Khách thay đổi kế hoạch chăm sóc.' : 'Cửa hàng không thể phục vụ · Đã trao đổi lại khung giờ với khách.' } : {}),
      }
    })
  })
}
