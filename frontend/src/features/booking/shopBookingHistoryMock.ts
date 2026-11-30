import type { ShopAppointment } from './shopBookingData'
import { addDays, displayDate } from './shopBookingLogic.ts'

export function createShopCareHistoryMock(day: string, pet: string, weight: string): NonNullable<ShopAppointment['history']> {
  const visits = [
    {
      daysAgo: 14,
      service: 'Tắm & cắt tỉa',
      notes: `Đã tắm, sấy khô và tỉa gọn lông chân, bụng cho ${pet}. Cân nặng ghi nhận: ${weight} kg. Bé hơi nhạy với máy sấy, đã dùng chế độ gió nhẹ. Chủ nuôi hài lòng với kiểu lông và đã nhận bé.`,
    },
    {
      daysAgo: 35,
      service: 'Vệ sinh tai & móng',
      notes: `Đã vệ sinh vành tai, cắt móng và tỉa lông bàn chân cho ${pet}. Bé hợp tác tốt trong lúc chăm sóc. Đã nhắc chủ nuôi giữ bàn chân khô sau khi đi dạo.`,
    },
    {
      daysAgo: 56,
      service: 'Tắm dưỡng lông',
      notes: `Đã tắm dưỡng, gỡ rối nhẹ và chải lông cho ${pet}. Lông mềm, sạch sau khi hoàn tất. Chủ nuôi yêu cầu giữ độ dài lông hiện tại và đã được hướng dẫn chải lông tại nhà.`,
    },
    {
      daysAgo: 84,
      service: 'Chăm sóc toàn diện',
      notes: `Đã tắm, cắt tỉa tạo kiểu, vệ sinh tai và cắt móng cho ${pet}. Cân nặng ghi nhận: ${weight} kg. Bé được nghỉ giữa các bước chăm sóc; đã gửi ảnh kết quả và bàn giao cho chủ nuôi lúc 15:30.`,
    },
    {
      daysAgo: 112,
      service: 'Tắm vệ sinh',
      notes: `Lần đầu ${pet} đến cửa hàng. Đã dành thời gian cho bé làm quen nhân viên trước khi tắm và sấy. Chủ nuôi lưu ý thao tác nhẹ quanh mặt; thông tin đã được ghi lại cho các lần chăm sóc sau.`,
    },
  ]
  return visits.map(({ daysAgo, ...visit }) => ({ date: displayDate(addDays(day, -daysAgo)), ...visit }))
}
