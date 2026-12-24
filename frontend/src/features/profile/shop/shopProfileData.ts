import shopPhoto from '../../../assets/search/window-pets.jpg'
import { bookingShops } from '../../booking/bookingShops'
import { readPreference, shopOwnerPreferenceKey } from '../../settings/accountPreferences'
import { places } from '../../places/mapPlaces'
import { accountId, profileVideos, publicProfileVideos } from '../user/profileData'


export const ownShopProfilePath = '/shop/profile'
export const ownShopOverviewPath = '/shop/overview'
export const publicShopProfilePath = '/shops/petlovers/profile'
export const ownShopInformationPath = `${ownShopProfilePath}/information`
export const ownShopManagementPath = `${ownShopInformationPath}/edit`
export const publicShopInformationPath = `${publicShopProfilePath}/information`
export const publicShopLocationPath = `${publicShopInformationPath}/location`
export const ownShopReviewsPath = `${ownShopProfilePath}/reviews`
export const ownShopServicesPath = `${ownShopProfilePath}/services`
export const publicShopReviewsPath = `${publicShopProfilePath}/reviews`
export const publicShopServicesPath = `${publicShopProfilePath}/services`
export const shopAccountId = accountId(bookingShops.petlovers.name)

export const shopProfile = { name: 'PetLover Shop', initials: 'PL', image: shopPhoto, isShop: true, email: 'petlovershop123@gmail.com' }
export const shopPlace = places.find(({ id }) => id === 'petlovers')!
export const shopVideos = profileVideos
export const likedShopVideos = publicProfileVideos.slice(3)

export const shopInformation = {
  name: shopProfile.name,
  category: 'Spa & chăm sóc thú cưng',
  phone: '028 3822 4567',
  pets: 'Chó, Mèo',
  address: '123 Nguyễn Đình Chiểu, Phường Xuân Hòa, TP. Hồ Chí Minh',
  headline: 'Chăm sóc bằng cả yêu thương',
  description: 'Một không gian ấm áp để mỗi lần ghé spa đều thật an tâm. Từ khu vực tắm, cắt tỉa đến góc chờ đón, PetLover luôn mong mang lại trải nghiệm nhẹ nhàng cho cả bé và gia đình.',
  opensAt: '08:00',
  closesAt: '18:00',
}
export const shopRating = { score: '4,9', reviews: 128, followers: 286 }

type ShopHours = { opensAt: string; closesAt: string }
export const shopWeekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'] as const
export type ShopClosure =
  | { id: string; mode: 'days'; startDate: string; endDate: string; reason?: string }
  | { id: string; mode: 'from-now'; startAt: string; endAt: string; reason?: string }

function closuresStorageKey(shopId: string) {
  return `shop-closures:${shopId}`
}

export function readShopClosures(shopId: string): ShopClosure[] {
  try {
    const raw = localStorage.getItem(closuresStorageKey(shopId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveShopClosures(shopId: string, closures: ShopClosure[]) {
  try {
    localStorage.setItem(closuresStorageKey(shopId), JSON.stringify(closures))
  } catch {
    // Ignore storage quota errors
  }
}

export const shopInformationDraftKey = 'shop-information-draft'
export type ShopInformationDraft = typeof shopInformation & {
  email?: string
  paused?: boolean
  weeklyHours?: ShopHours[]
  pin?: { x: number; y: number }
  submitted?: boolean
}

export function readPublishedShop(): ShopInformationDraft {
  const legacy = readPreference<Partial<ShopInformationDraft>>(shopInformationDraftKey, {})
  return readPreference<{ published: ShopInformationDraft }>('shop-review', {
    published: { ...shopInformation, ...(!legacy.submitted ? legacy : {}), submitted: false },
  }).published
}
export function getShopHours(draft: ShopInformationDraft, day: number): ShopHours {
  return draft.weeklyHours?.[day] ?? { opensAt: draft.opensAt, closesAt: draft.closesAt }
}

export type ShopService = {
  id: string
  name: string
  pets: string
  duration: string
  price: number | null
  active: boolean
  category?: string
  description?: string
}

const shopServices: ShopService[] = [
  { id: 'bath', name: 'Tắm vệ sinh', pets: 'Chó, Mèo', duration: '60 phút', price: 250000, active: true },
  { id: 'groom', name: 'Tắm & cắt tỉa', pets: 'Chó, Mèo', duration: '90 phút', price: 350000, active: true },
  { id: 'ears-nails', name: 'Vệ sinh tai & móng', pets: 'Chó, Mèo', duration: '30 phút', price: 100000, active: true, category: 'Vệ sinh', description: 'Làm sạch tai bằng dung dịch chuyên dụng, cắt và mài móng nhẹ nhàng. Giúp bé sạch sẽ, thoải mái hơn sau mỗi lần chăm sóc.' },
  { id: 'full-care', name: 'Chăm sóc toàn diện', pets: 'Chó, Mèo', duration: '120 phút', price: 450000, active: true },
  { id: 'coat-bath', name: 'Tắm dưỡng lông', pets: 'Chó', duration: '75 phút', price: 320000, active: true },
  { id: 'detangle', name: 'Gỡ rối lông', pets: 'Chó, Mèo', duration: '45 phút', price: 150000, active: false },
]

export function readShopServices() {
  return readPreference('shop-services', shopServices)
}

export function saveShopServices(services: ShopService[]) {
  localStorage.setItem('pawtner:settings:shop-services', JSON.stringify(services))
}

export function setShopOwner(value: boolean) {
  const key = shopOwnerPreferenceKey()
  if (key) localStorage.setItem(key, JSON.stringify(value))
}
