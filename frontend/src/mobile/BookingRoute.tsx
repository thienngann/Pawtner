import { useSearchParams } from 'react-router-dom'
import { readPreference } from '../features/settings/accountPreferences'
import useDesktopViewport from '../shared/layout/useDesktopViewport'
import DesktopShopLayout from '../desktop/user/DesktopShopLayout'
import ShopBooking from './shop/booking/ShopBooking'
import CustomerBooking from './user/booking/CustomerBooking'

export default function BookingRoute() {
  const [searchParams] = useSearchParams()
  const desktop = useDesktopViewport()
  const requestedId = searchParams.get('appointment')

  if (!readPreference('shop-owner', false)) return <CustomerBooking requestedId={requestedId} />

  const booking = <ShopBooking requestedId={requestedId} />
  return desktop ? <DesktopShopLayout>{booking}</DesktopShopLayout> : booking
}
