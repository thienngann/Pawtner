import { Calendar } from 'lucide-react'
import { useState } from 'react'
import type { ComponentPropsWithoutRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { MapPlace } from '../../../features/places/mapPlaces'
import { publicShopServicesPath } from '../../../features/profile/shop/shopProfileData'
import type { ShopDetails } from '../../../features/shops/shopApi'
import ScheduleBookingDialog from '../../user/booking/ScheduleBookingDialog'
import ShopVisitActions from '../../user/places/ShopVisitActions'

export default function ShopProfileBookingAction({ apiShop, place, desktop = false }: {
  apiShop?: ShopDetails
  place?: MapPlace
  desktop?: boolean
}) {
  const navigate = useNavigate()
  const [bookingOpen, setBookingOpen] = useState(false)
  const className = desktop ? 'owner-button' : 'flex min-h-[43px] items-center justify-center gap-1.5 rounded-pill border border-auth-line bg-post-cream px-1.5 text-xs font-bold text-cocoa focus-visible:outline-amber disabled:opacity-50 min-[390px]:gap-2.5'

  function bookingButton({ children, ...props }: ComponentPropsWithoutRef<'button'>) {
    return <button type="button" className={className} {...props}>
      <Calendar size={desktop ? 17 : 20} className="shrink-0" aria-hidden="true" />
      {children}
    </button>
  }

  if (apiShop) return <ShopVisitActions shop={apiShop} details={apiShop} desktop={desktop} renderBookingButton={bookingButton} />

  if (!place) return (
    <Link className={className} to={publicShopServicesPath}>
      <Calendar size={desktop ? 17 : 20} className="shrink-0" aria-hidden="true" />Đặt lịch
    </Link>
  )

  if (!/^[0-9a-f-]{36}$/i.test(place.id)) return bookingButton({ children: 'Chưa hỗ trợ đặt lịch', disabled: true, title: 'Cửa hàng chưa có dữ liệu đặt lịch trên hệ thống.' })

  return (
    <>
      {bookingButton({ children: 'Đặt lịch', 'aria-haspopup': 'dialog', onClick: () => setBookingOpen(true) })}
      {bookingOpen && <ScheduleBookingDialog place={place} onClose={() => setBookingOpen(false)}
        onBooked={desktop ? () => navigate('/booking') : undefined} />}
    </>
  )
}
