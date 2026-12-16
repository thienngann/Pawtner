import coffeePin from '../../assets/map-pins/pet-coffee.svg'
import healthPin from '../../assets/map-pins/pet-health.svg'
import hotelPin from '../../assets/map-pins/pet-hotel.svg'
import shopPin from '../../assets/map-pins/pet-shop.svg'
import spaPin from '../../assets/map-pins/pet-spa.svg'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'

export const shopMapTypes = ['Pet shop', 'Thú y', 'Pet coffee', 'Spa & Grooming', 'Khách sạn thú cưng'] as const
export type ShopMapType = (typeof shopMapTypes)[number]

const pins = {
  'Pet shop': shopPin,
  'Thú y': healthPin,
  'Pet coffee': coffeePin,
  'Spa & Grooming': spaPin,
  'Khách sạn thú cưng': hotelPin,
} satisfies Record<ShopMapType, string>

export function getShopMapType(category?: string | null): ShopMapType {
  const normalized = normalizeSearch(category?.trim() ?? '')
  return shopMapTypes.find((type) => normalized === normalizeSearch(type))
    ?? (normalized.includes('spa') || normalized.includes('groom') ? 'Spa & Grooming' : 'Pet shop')
}

export function getShopMapPin(category?: string | null) {
  return pins[getShopMapType(category)]
}
