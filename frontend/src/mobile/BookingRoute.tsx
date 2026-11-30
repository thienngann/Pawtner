import { useSearchParams } from 'react-router-dom'
import { readPreference } from '../features/settings/accountPreferences'
import useDesktopViewport from '../shared/layout/useDesktopViewport'
import ShopBooking from './shop/booking/ShopBooking'
import CustomerBooking from './user/booking/CustomerBooking'
import DesktopOwnerBooking from '../desktop/shop/DesktopOwnerBooking'

export default function BookingRoute() {
  const [searchParams] = useSearchParams()
  const desktop = useDesktopViewport()
  const requestedId = searchParams.get('appointment')

  if (!readPreference('shop-owner', false)) return <CustomerBooking requestedId={requestedId} />
  return desktop ? <DesktopOwnerBooking requestedId={requestedId} /> : <ShopBooking requestedId={requestedId} />
}
