import { useSavedCollection } from '../profile/savedCollections'
import { getSavedShops, setShopSaved } from '../shops/shopApi'

export type { SavedShop as SavedPlace } from '../shops/shopApi'
export { setShopSaved as setPlaceSaved }

function loadSavedPlaces(owner: string | undefined, signal: AbortSignal) {
  return getSavedShops(signal, owner)
}

export function useSavedPlaces(owner?: string) {
  return useSavedCollection('places', loadSavedPlaces, owner)
}
