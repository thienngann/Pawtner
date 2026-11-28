import { useSearchParams } from 'react-router-dom'
import { readPreference } from '../features/settings/accountPreferences'
import ShopBooking from './shop/booking/ShopBooking'
import CustomerBooking from './user/booking/CustomerBooking'

export default function BookingRoute() {
  const [searchParams] = useSearchParams()
  const requestedId = searchParams.get('appointment')

  return readPreference('shop-owner', false)
    ? <ShopBooking requestedId={requestedId} />
    : <CustomerBooking requestedId={requestedId} />
}
