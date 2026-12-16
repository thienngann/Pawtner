import { useSearchParams } from 'react-router-dom'
import { useAuthSession } from '../features/auth/authSession'
import { readPreference } from '../features/settings/accountPreferences'
import useDesktopViewport from '../shared/layout/useDesktopViewport'
import ShopBooking from './shop/booking/ShopBooking'
import CustomerBooking from './user/booking/CustomerBooking'
import DesktopOwnerBooking from '../desktop/shop/DesktopOwnerBooking'

export default function BookingRoute() {
  const [searchParams] = useSearchParams()
  const desktop = useDesktopViewport()
  const requestedId = searchParams.get('appointment')

  const session = useAuthSession()
  const isShopOwnerMode = session?.user.role === 'SHOP_OWNER' && (!desktop || readPreference('shop-owner', false))
  if (!isShopOwnerMode) return <CustomerBooking key={session?.user.id} requestedId={requestedId} />
  return desktop ? <DesktopOwnerBooking key={session.user.id} requestedId={requestedId} /> : <ShopBooking key={session.user.id} requestedId={requestedId} />
}
