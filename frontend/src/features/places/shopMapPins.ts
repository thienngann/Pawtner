import coffeePin from '../../assets/map-pins/pet-coffee.svg'
import coffeePinRaw from '../../assets/map-pins/pet-coffee.svg?raw'
import healthPin from '../../assets/map-pins/pet-health.svg'
import healthPinRaw from '../../assets/map-pins/pet-health.svg?raw'
import hotelPin from '../../assets/map-pins/pet-hotel.svg'
import hotelPinRaw from '../../assets/map-pins/pet-hotel.svg?raw'
import shopPin from '../../assets/map-pins/pet-shop.svg'
import shopPinRaw from '../../assets/map-pins/pet-shop.svg?raw'
import spaPin from '../../assets/map-pins/pet-spa.svg'
import spaPinRaw from '../../assets/map-pins/pet-spa.svg?raw'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'

export const shopMapTypes = ['Pet shop', 'Thú y', 'Pet coffee', 'Spa & Grooming', 'Khách sạn thú cưng'] as const
export type ShopMapType = (typeof shopMapTypes)[number]

const SELECTED_PIN_FILL = '#703800'

function toSelectedPinDataUrl(svgMarkup: string) {
  const recolored = svgMarkup.replace(/fill="#F5A623"/gi, `fill="${SELECTED_PIN_FILL}"`)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(recolored)}`
}

const pins = {
  'Pet shop': shopPin,
  'Thú y': healthPin,
  'Pet coffee': coffeePin,
  'Spa & Grooming': spaPin,
  'Khách sạn thú cưng': hotelPin,
} satisfies Record<ShopMapType, string>

const selectedPins = {
  'Pet shop': toSelectedPinDataUrl(shopPinRaw),
  'Thú y': toSelectedPinDataUrl(healthPinRaw),
  'Pet coffee': toSelectedPinDataUrl(coffeePinRaw),
  'Spa & Grooming': toSelectedPinDataUrl(spaPinRaw),
  'Khách sạn thú cưng': toSelectedPinDataUrl(hotelPinRaw),
} satisfies Record<ShopMapType, string>

export function getShopMapType(category?: string | null): ShopMapType {
  const normalized = normalizeSearch(category?.trim() ?? '')
  return shopMapTypes.find((type) => normalized === normalizeSearch(type))
    ?? (normalized.includes('spa') || normalized.includes('groom') ? 'Spa & Grooming' : 'Pet shop')
}

export function getShopMapPin(category?: string | null, selected = false) {
  const type = getShopMapType(category)
  return selected ? selectedPins[type] : pins[type]
}
