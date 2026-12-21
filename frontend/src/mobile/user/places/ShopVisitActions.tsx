import { uiText } from '../../../features/settings/accountLanguage'
import { useState } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthSession } from '../../../features/auth/authSession'
import type { PlaceService } from '../../../features/places/mapPlaces'
import { getShop, shopBookingServices } from '../../../features/shops/shopApi'
import type { ShopDetails, ShopSummary } from '../../../features/shops/shopApi'
import Button from '../../../shared/ui/Button'
import { NoBookingServicesDialog } from '../booking/BookingDialogs'
import ScheduleBookingDialog from '../booking/ScheduleBookingDialog'

type BookingButtonProps = Pick<ComponentPropsWithoutRef<'button'>, 'aria-haspopup' | 'disabled' | 'onClick'> & { children: string }

export default function ShopVisitActions({ shop, details: loadedDetails, desktop, loadOnBook = false, initialService, onClearService, renderBookingButton }: {
  shop: Pick<ShopSummary, 'id' | 'acceptingBookings'>
  details?: ShopDetails
  desktop: boolean
  loadOnBook?: boolean
  initialService?: PlaceService
  onClearService?: () => void
  renderBookingButton?: (props: BookingButtonProps) => ReactNode
}) {
  const [bookingOpen, setBookingOpen] = useState(false)
  const [fetchedDetails, setFetchedDetails] = useState<ShopDetails>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showNoServices, setShowNoServices] = useState(false)
  const session = useAuthSession()
  const navigate = useNavigate()
  const details = loadedDetails ?? fetchedDetails
  const currentShop = details ?? shop

  async function openBooking() {
    let bookingDetails = details
    if (loadOnBook) {
      setLoading(true)
      setError('')
      try {
        bookingDetails = await getShop(shop.id)
        setFetchedDetails(bookingDetails)
      } catch (error) {
        setError(error instanceof Error ? error.message : 'Không thể tải thông tin cửa hàng.')
        return
      } finally {
        setLoading(false)
      }
    }
    if (!bookingDetails?.acceptingBookings) return
    if (!bookingDetails.services.some(({ durationMinutes }) => durationMinutes !== null)) {
      setShowNoServices(true)
      return
    }
    if (!session) {
      navigate('/login')
      return
    }
    setBookingOpen(true)
  }

  function closeBooking() {
    setBookingOpen(false)
    onClearService?.()
  }

  const services = shopBookingServices(details).filter(({ duration }) => duration)
  const bookingButtonProps: BookingButtonProps = {
    disabled: loading || !currentShop.acceptingBookings || (!details && !loadOnBook),
    'aria-haspopup': currentShop.acceptingBookings && (loadOnBook || details?.services.length === 0 || (session && services.length > 0))
      ? 'dialog' : undefined,
    onClick: () => void openBooking(),
    children: loading ? 'Đang tải…' : 'Đặt lịch',
  }
  const statusClass = renderBookingButton ? 'order-last col-span-full basis-full' : ''

  return (
    <>
      {renderBookingButton ? renderBookingButton(bookingButtonProps) : (
        <div className="flex gap-2">
          <Button size="compact" className="min-w-0 flex-1 disabled:opacity-50 lg:!text-sm" {...bookingButtonProps} />
          <Button size="compact" variant="outline" className="min-w-0 flex-1 lg:!text-sm"
            onClick={() => navigate(`/chat/${encodeURIComponent(shop.id)}`)}>{uiText('Liên hệ')}</Button>
        </div>
      )}
      {!currentShop.acceptingBookings && (
        <p className={`mt-1 text-xs text-muted ${statusClass}`}>{uiText('Cửa hàng đang tạm ngưng nhận lịch.')}</p>
      )}
      {showNoServices && <NoBookingServicesDialog onClose={() => setShowNoServices(false)} />}
      {error && <p role="alert" className={`mt-1 text-xs text-booking-danger ${statusClass}`}>{uiText(error)}</p>}
      {details?.acceptingBookings && services.length > 0 && session && (bookingOpen || initialService) && (
        <ScheduleBookingDialog
          place={{
            id: details.id, name: details.name, address: details.address ?? undefined, hours: details.openingHours ?? undefined,
            photos: details.photos.length ? details.photos : details.imageUrl ? [details.imageUrl] : [],
            services, weeklyHours: details.weeklyHours, serverBooking: true,
          }}
          initialService={initialService}
          onClose={closeBooking}
          onBooked={desktop ? () => { closeBooking(); navigate('/booking') } : undefined}
        />
      )}
    </>
  )
}
