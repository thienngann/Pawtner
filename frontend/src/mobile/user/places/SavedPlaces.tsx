import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuthSession } from '../../../features/auth/authSession'
import { useSavedPlaces } from '../../../features/places/savedPlaces'
import { mapShopIds, placesForViewport, type MapPlace } from '../../../features/places/mapPlaces'
import { ownShopProfilePath } from '../../../features/profile/shop/shopProfileData'
import SavedPlaceList from '../../shared/profile/SavedPlaceList'
import Button from '../../../shared/ui/Button'
import ScheduleBookingDialog from '../booking/ScheduleBookingDialog'
import '../../../desktop/user/desktopProfile.css'

export default function SavedPlaces() {
  const { accountId } = useParams()
  const desktop = useDesktopViewport()
  const navigate = useNavigate()
  const [bookingPlace, setBookingPlace] = useState<MapPlace>()
  const session = useAuthSession()
  const owner = accountId === session?.user.id ? undefined : accountId
  const saved = useSavedPlaces(owner)
  const backTo = owner ? '/profile/' + owner : session?.user.role === 'SHOP_OWNER' ? ownShopProfilePath : '/profile'

  const content = (
    <>
      <header className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-1 lg:gap-2 lg:px-0 lg:pb-0 lg:pt-0">
        <Link to={backTo} aria-label="Quay lại hồ sơ" className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber lg:size-8">
          <ChevronLeft size={24} />
        </Link>
        <h1 id="saved-places-title" className="text-lg font-bold lg:text-xl">Địa điểm đã lưu{!desktop && ` (${saved.items?.length ?? 0})`}</h1>
      </header>
      <section aria-labelledby="saved-places-title" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5 lg:mt-4 lg:px-1 lg:pb-6 lg:pt-1">
        <SavedPlaceList {...saved} readOnly={Boolean(owner)} actions={item => {
          const place = placesForViewport(desktop).find(({ id }) => mapShopIds[id] === item.shopId)
          if (!place) return null
          return <div className="flex flex-wrap items-center gap-2 pt-2">
            <Link to={`/map?place=${place.id}`} className="font-semibold text-cocoa underline">Xem trên bản đồ</Link>
            <Link to={`/chat/${place.id}`} className="font-semibold text-cocoa underline">Liên hệ</Link>
            {item.acceptingBookings && <Button size="compact" onClick={() => setBookingPlace({ ...place, name: item.name ?? place.name })}>Đặt lịch</Button>}
          </div>
        }} />
      </section>
      {bookingPlace && <ScheduleBookingDialog place={bookingPlace} onClose={() => setBookingPlace(undefined)} onBooked={desktop ? () => navigate('/booking') : undefined} />}
    </>
  )

  return desktop ? (
    <div className="desktop-home desktop-profile">
      <DesktopSidebar />
      <main className="flex min-h-0 min-w-0 flex-col overflow-hidden px-5 pt-4">{content}</main>
    </div>
  ) : <AuthLayout lockViewport>{content}</AuthLayout>
}
