import corgi from '../../../assets/pets/corgi.jpg'
import shopPhoto from '../../../assets/search/window-pets.jpg'
import { bookingShops } from '../../booking/bookingShops'
import { readPreference } from '../../settings/accountPreferences'
import { places } from '../../places/mapPlaces'
import { accountId, profileVideos, publicProfileVideos } from '../user/profileData'
import { signedInEmail } from '../../moderation/session'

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
export const shopVideos = profileVideos.map((video, index) => index === 1 ? { ...video, image: corgi } : video)
export const savedShopVideos = publicProfileVideos.slice(0, 6)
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
export const shopInformationDraftKey = 'shop-information-draft'
export type ShopInformationDraft = typeof shopInformation & {
  email?: string
  paused?: boolean
  weeklyHours?: ShopHours[]
  pin?: { x: number; y: number }
  submitted?: boolean
}

export const shopReviewFields = {
  name: 'Tên cửa hàng', category: 'Loại hình', phone: 'Số điện thoại', address: 'Địa chỉ',
  email: 'Email liên hệ', opensAt: 'Giờ mở cửa', closesAt: 'Giờ đóng cửa',
  weeklyHours: 'Giờ theo ngày', paused: 'Tạm ngưng nhận lịch', pin: 'Ghim bản đồ',
} as const
type ShopReviewField = keyof typeof shopReviewFields
type ShopReviewDecision = import('./shopRegistration').ShopReviewDecision
type ShopChange = { id: string; email: string; date: string; patch: Partial<ShopInformationDraft>; previous?: Partial<ShopInformationDraft>; status?: ShopReviewDecision; note?: string }

function readShopReview() {
  const legacy = readPreference<Partial<ShopInformationDraft>>(shopInformationDraftKey, {})
  return readPreference<{ published: ShopInformationDraft; requests: ShopChange[] }>('shop-review', {
    published: { ...shopInformation, ...(!legacy.submitted ? legacy : {}), submitted: false },
    requests: legacy.submitted ? [{
      id: 'legacy', email: shopProfile.email, date: '', patch: diffShop(shopInformation, legacy), previous: shopInformation,
    }] : [],
  })
}

function diffShop(base: ShopInformationDraft, next: Partial<ShopInformationDraft>) {
  const patch: Partial<ShopInformationDraft> = {}
  for (const key of Object.keys(shopReviewFields) as ShopReviewField[]) {
    const fallback = key === 'pin' ? { x: 39, y: 28 } : key === 'paused' ? false : key === 'email' ? '' : null
    if (Object.hasOwn(next, key) && JSON.stringify(base[key] ?? fallback) !== JSON.stringify(next[key] ?? fallback)) {
      Object.assign(patch, { [key]: next[key] ?? null })
    }
  }
  return patch
}

export function readPublishedShop() {
  return readShopReview().published
}

export function listShopChanges() {
  return readShopReview().requests.filter(({ patch }) => Object.keys(patch).length)
}

export function readShopInformationDraft(): ShopInformationDraft {
  const { published, requests } = readShopReview()
  const latest = requests.find(({ email, id }) => email === signedInEmail() || id === 'legacy')
  const pending = latest && !latest.status ? latest : undefined
  const draft = latest?.status === 'revision' ? latest : pending
  return { ...published, ...draft?.patch, submitted: Boolean(pending && Object.keys(pending.patch).length) }
}

export function submitShopChange(next: ShopInformationDraft) {
  const state = readShopReview()
  const email = signedInEmail() || shopProfile.email
  const patch = diffShop(state.published, next)
  const existing = state.requests.find((item) => !item.status && (item.email === email || item.id === 'legacy'))
  if (!Object.keys(patch).length) return false
  if (existing && JSON.stringify(existing.patch) === JSON.stringify(patch)) return false
  state.requests = state.requests.filter((item) => item !== existing)
  state.requests.unshift({ id: crypto.randomUUID(), email, date: new Date().toISOString(), patch, previous: state.published })
  localStorage.setItem('pawtner:settings:shop-review', JSON.stringify(state))
  return true
}

export function reviewShopChange(id: string, status: ShopReviewDecision, note: string) {
  const state = readShopReview()
  const request = state.requests.find((item) => item.id === id && !item.status)
  if (!request) throw new Error('Yêu cầu đã được cập nhật. Vui lòng tải lại danh sách.')
  request.status = status
  request.note = note
  if (status === 'approved') state.published = { ...state.published, ...request.patch }
  localStorage.setItem('pawtner:settings:shop-review', JSON.stringify(state))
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
  localStorage.setItem('pawtner:settings:shop-owner', JSON.stringify(value))
}
