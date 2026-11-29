import { useSearchParams } from 'react-router-dom'
import { readPreference } from '../features/settings/accountPreferences'
import useDesktopViewport from '../shared/layout/useDesktopViewport'
import ShopBooking from './shop/booking/ShopBooking'
import CustomerBooking from './user/booking/CustomerBooking'

export default function BookingRoute() {
  const [searchParams] = useSearchParams()
  const desktop = useDesktopViewport()
  const requestedId = searchParams.get('appointment')

  return !desktop && readPreference('shop-owner', false)
    ? <ShopBooking requestedId={requestedId} />
    : <CustomerBooking requestedId={requestedId} />
}
