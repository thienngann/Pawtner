import { samplePhotos } from './shopPhotos'
import type { ShopRegistration } from './shopRegistration'

export function sampleRegistrations(): ShopRegistration[] {
  const samples = [
    ['minhanh', 'Paw House', 'Spa & chăm sóc thú cưng', '128 Nguyễn Đình Chiểu, TP. Hồ Chí Minh', '26', ''],
    ['thaonhi', 'Miu Pet Boutique', 'Cửa hàng thú cưng', '42 Trần Duy Hưng, Hà Nội', '25', ''],
    ['hoangnam', 'Bông Pet Spa', 'Spa & chăm sóc thú cưng', '18 Nguyễn Văn Linh, Đà Nẵng', '24', ''],
    ['happy', 'Happy Tails', 'Cửa hàng thú cưng', '70 Thái Hà, Hà Nội', '21', 'approved'],
    ['nha-cun', 'Nhà Của Cún', 'Cửa hàng thú cưng', '52 Nguyễn Gia Trí, TP. Hồ Chí Minh', '20', 'rejected'],
  ] as const

  return samples.map(([id, name, category, address, day, status]) => ({
    email: `${id}@shop.pawtner.demo`,
    details: { name, category, address, phone: '000 000 0000', opensAt: '08:00', closesAt: '20:00', pin: { x: 39, y: 28 } },
    license: new File([`Tài liệu mô phỏng giấy phép của ${name}. Không có giá trị pháp lý.`], `Giay-phep-mau-${id}.txt`, { type: 'text/plain' }),
    photos: samplePhotos.slice(0, 3),
    services: [{ id: 'bath', name: 'Tắm vệ sinh', pets: 'Chó, Mèo', duration: '60 phút', price: 250000, active: true }],
    created: `2026-11-${day}T09:00:00+07:00`,
    review: status ? { status, date: `2026-11-${day}T15:00:00+07:00`, note: status === 'rejected' ? 'Cần bổ sung giấy phép có thông tin địa chỉ cửa hàng.' : 'Thông tin trong hồ sơ đã được xác minh.' } : undefined,
  }))
}