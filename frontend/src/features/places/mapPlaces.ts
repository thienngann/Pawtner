import shopPhoto from '../../assets/search/shorthair.jpg'
import petsPhoto from '../../assets/search/pets.jpg'
import windowPhoto from '../../assets/search/window-pets.jpg'
import { bookingShops } from '../booking/bookingShops'

export const placeTypes = ['Thú y', 'Pet shop', 'Khách sạn thú cưng'] as const
export type PlaceType = (typeof placeTypes)[number] | 'Pet coffee'

export type PlaceService = {
  name: string
  description: string
  duration: string
  price: number | null
}

export function formatServicePrice(price: number | null) {
  return price === null ? 'Liên hệ báo giá' : `${price.toLocaleString('vi-VN')} đ`
}

export type MapPlace = {
  id: keyof typeof bookingShops
  name: string
  description: string
  type: PlaceType
  serviceCategory?: 'Spa & Grooming'
  veterinaryFacility?: 'hospital' | 'clinic'
  distance: number
  photos: string[]
  rating?: number
  reviews?: number
  address?: string
  hours?: string
  phone?: string
  services: [PlaceService, ...PlaceService[]]
}

const grooming: PlaceService[] = [
  { name: 'Cắt tỉa lông', description: 'Chải gỡ rối và tỉa gọn lông theo dáng của bé.', duration: '45 phút', price: 200000 },
  { name: 'Cắt móng & vệ sinh tai', description: 'Cắt gọn móng và làm sạch vành tai.', duration: '20 phút', price: 80000 },
]
const vetServices: MapPlace['services'] = [
  { name: 'Khám sức khỏe tổng quát', description: 'Kiểm tra thể trạng và trao đổi với bác sĩ thú y.', duration: '30 phút', price: 250000 },
  { name: 'Tư vấn tiêm chủng', description: 'Xem lại hồ sơ tiêm và trao đổi về các mũi tiếp theo.', duration: '20 phút', price: 150000 },
  { name: 'Tái khám', description: 'Đánh giá lại tình trạng của bé sau lần khám trước.', duration: '20 phút', price: 180000 },
]

export const places: (MapPlace & { pinClass: string })[] = [
  {
    id: 'petlovers', name: bookingShops.petlovers.name, description: 'Cửa hàng thú cưng',
    type: 'Pet shop', rating: 5, reviews: 128, distance: 2, photos: [shopPhoto, windowPhoto],
    address: '111, Tố Hữu, Quận 1', hours: '8:00 - 21:00', phone: '0123456789',
    services: [
      { name: 'Tắm vệ sinh', description: 'Tắm, sấy khô và chải lông cho bé.', duration: '60 phút', price: 250000 },
      ...grooming,
    ],
    pinClass: 'col-start-2 row-start-4 -translate-x-1/2 -translate-y-full',
  },
  {
    id: 'petpro', name: bookingShops.petpro.name, description: 'Bệnh viện thú y',
    type: 'Thú y', veterinaryFacility: 'hospital', distance: 5, photos: [petsPhoto], rating: 4.5, reviews: 76,
    address: '18, Nguyễn Cơ Thạch, TP. Thủ Đức', hours: '8:00 - 20:00', phone: '0000000001',
    services: vetServices,
    pinClass: 'col-start-3 row-start-2 -translate-x-1/2 -translate-y-1/2',
  },
  {
    id: 'petcare-pawpaw', name: bookingShops['petcare-pawpaw'].name, description: 'Cửa hàng thú cưng',
    type: 'Pet shop', distance: 8, photos: [windowPhoto], rating: 4.2, reviews: 48,
    address: '35, Nguyễn Thị Thập, Quận 7', hours: '9:00 - 20:30', phone: '0000000002',
    services: [
      { name: 'Tắm & vệ sinh toàn diện', description: 'Tắm, sấy và vệ sinh móng, tai cho bé.', duration: '60 phút', price: 250000 },
      ...grooming,
    ],
    pinClass: 'col-start-1 row-start-6 ml-[20%] -translate-y-1/2',
  },
  {
    id: 'pawcare-clinic', name: bookingShops['pawcare-clinic'].name, description: 'Phòng khám thú y',
    type: 'Thú y', veterinaryFacility: 'clinic', distance: 6, photos: [shopPhoto, windowPhoto], rating: 4.6, reviews: 94,
    address: '42, Nguyễn Duy Trinh, TP. Thủ Đức', hours: '8:00 - 20:00', phone: '0000000003',
    services: vetServices,
    pinClass: 'col-start-3 row-start-5 -translate-x-1/2 -translate-y-1/2',
  },
  {
    id: 'milu-pet-spa', name: bookingShops['milu-pet-spa'].name, description: 'Spa thú cưng',
    type: 'Pet shop', serviceCategory: 'Spa & Grooming', distance: 4, photos: [windowPhoto, shopPhoto], rating: 4.8, reviews: 63,
    address: '27, Nguyễn Gia Trí, Bình Thạnh', hours: '9:00 - 20:00', phone: '0000000004',
    services: [
      { name: 'Tắm và cắt tỉa', description: 'Tắm, sấy và cắt tỉa lông theo dáng của bé.', duration: '90 phút', price: 250000 },
      ...grooming,
    ],
    pinClass: 'col-start-2 row-start-3 -translate-x-1/2 -translate-y-1/2',
  },
  {
    id: 'happy-paws-hotel', name: bookingShops['happy-paws-hotel'].name, description: 'Khách sạn thú cưng',
    type: 'Khách sạn thú cưng', distance: 7, photos: [petsPhoto, windowPhoto], rating: 4.7, reviews: 82,
    address: '15, Xuân Thủy, TP. Thủ Đức', hours: '7:00 - 22:00', phone: '0000000005',
    services: [
      { name: 'Lưu trú trong ngày', description: 'Trông bé trong ngày và dành thời gian cho bé vận động.', duration: 'Trong ngày', price: 250000 },
      { name: 'Lưu trú qua đêm', description: 'Chỗ nghỉ riêng và theo dõi bé trong thời gian lưu trú.', duration: '1 đêm', price: 350000 },
      { name: 'Trông giữ theo giờ', description: 'Trông bé trong thời gian ngắn khi bạn bận.', duration: '1 giờ', price: 60000 },
    ],
    pinClass: 'col-start-1 row-start-3 ml-[20%] -translate-y-1/2',
  },
]

export const petCarePawPawId = 'petcare-pawpaw'

export function placesForViewport(desktop: boolean) {
  return desktop ? places.filter(({ id }) => id !== petCarePawPawId) : places
}

const savedKey = 'pawtner-saved-places'
const additionalSavedIds = ['milu-pet-spa', 'happy-paws-hotel']
const savedVersionKey = 'pawtner-saved-places-version'
const savedVersion = '3'
export const defaultSavedId = 'petlovers'
const previousDemoSavedIds = [defaultSavedId, ...additionalSavedIds]
const defaultSavedIds = [...previousDemoSavedIds, 'petpro', 'petcare-pawpaw', 'pawcare-clinic']

export function readSavedPlaces() {
  const storedIds = localStorage.getItem(savedKey)
  if (storedIds === null) return [...defaultSavedIds]

  const storedVersion = localStorage.getItem(savedVersionKey)
  const stored = storedIds.split(',').filter(Boolean)
  const ids = storedVersion === null ? [...new Set([...stored, ...additionalSavedIds])] : stored

  if (storedVersion !== savedVersion && ids.length === previousDemoSavedIds.length
    && previousDemoSavedIds.every((id) => ids.includes(id))) {
    return [...defaultSavedIds]
  }

  return ids
}

export function toggleSavedPlace(id: string) {
  const current = readSavedPlaces()
  const next = current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id]
  localStorage.setItem(savedKey, next.join(','))
  localStorage.setItem(savedVersionKey, savedVersion)
  return next
}
