import { ChevronLeft, ChevronRight, Clock, Heart, Phone, Pin, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import ScheduleBookingDialog from '../booking/ScheduleBookingDialog'
import { placesForViewport, readSavedPlaces, toggleSavedPlace } from '../../../features/places/mapPlaces'
import type { MapPlace } from '../../../features/places/mapPlaces'
import { setShopSaved, shopDetailsPath, type ShopSummary } from '../../../features/shops/shopApi'
import { useShops } from '../../../features/shops/useShopRequest'
import ShopVisitActions from './ShopVisitActions'
import '../../../desktop/user/desktopProfile.css'

type SavedCardPlace = Pick<MapPlace, 'name' | 'description' | 'photos' | 'rating' | 'reviews' | 'address' | 'hours' | 'phone'> & { id: string }

function SavedPlaceCard({ place, onRemove, onBook, shop, desktop }: {
  place: SavedCardPlace
  onRemove: () => void
  onBook?: () => void
  shop?: ShopSummary
  desktop: boolean
}) {
  const navigate = useNavigate()
  const { id, name, description, photos, rating, reviews, address, hours, phone } = place
  return (
    <article className="overflow-hidden rounded-hero border border-auth-line bg-white text-ink lg:grid lg:h-full lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-5 lg:p-5">
      <div className="lg:h-44">
        {photos[0] && <img src={photos[0]} alt="" className="aspect-square max-h-44 w-full rounded-field object-cover lg:aspect-auto lg:h-full lg:max-h-none" />}
      </div>
      <div className="flex min-w-0 flex-col gap-3 px-3.5 pb-4 pt-3.5 lg:gap-2 lg:p-0">
        <div className="flex items-start justify-between gap-2 lg:items-center">
          <h3 className="text-lg font-bold leading-6 lg:text-xl">{name}</h3>
          <button type="button" aria-label={`Bỏ lưu ${name}`} onClick={onRemove} className="grid size-8 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber lg:size-7">
            <Heart size={22} className="lg:size-[18px]" fill="currentColor" aria-hidden="true" />
          </button>
        </div>
        <p className="text-sm text-muted">{description}</p>
        {rating !== undefined && (
          <div className="flex items-center gap-1.5 text-sm text-muted">
            <span role="img" className="flex text-cocoa lg:text-amber" aria-label={`${rating} sao`}>
              {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} fill={star <= Math.round(rating) ? 'currentColor' : 'none'} aria-hidden="true" />)}
            </span>
            {reviews !== undefined && <span>({reviews})</span>}
          </div>
        )}
        {(address || hours || phone) && (
          <ul className="mt-1 space-y-3 text-sm lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-3 lg:gap-y-1.5 lg:space-y-0 lg:font-medium lg:[&_svg]:size-4">
            {address && <li className="lg:flex lg:items-start lg:gap-2"><Pin size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" />{address}</li>}
            {hours && <li className="lg:flex lg:items-start lg:gap-2"><Clock size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" />{hours}</li>}
            {phone && <li className="lg:col-span-2 lg:flex lg:items-center lg:gap-2"><Phone size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" /><a href={`tel:${phone}`}>{phone}</a></li>}
          </ul>
        )}
        <div className="contents lg:mt-auto lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-2 lg:pt-2">
          {onBook ? <div className="mt-1 grid grid-cols-2 gap-2 lg:order-2 lg:ml-auto lg:mt-0 lg:[&>button]:whitespace-nowrap">
            <Button size="large" variant="outline" onClick={() => navigate(`/chat/${id}`)}>Liên hệ</Button>
            <Button size="large" aria-haspopup="dialog" onClick={onBook}>Đặt lịch</Button>
          </div> : <Link to={shopDetailsPath(id)} className="text-sm font-bold text-cocoa underline lg:order-2">Thông tin cửa hàng</Link>}
          <Link to={`/map?place=${id}`} className="mt-1 flex items-center justify-end gap-1 text-right text-sm font-bold text-cocoa lg:order-1 lg:mt-0 lg:justify-self-start lg:text-left">
            Xem địa điểm trên bản đồ <ChevronRight size={15} className="shrink-0" aria-hidden="true" />
          </Link>
        </div>
        {shop && <ShopVisitActions shop={shop} desktop={desktop} loadOnBook />}
      </div>
    </article>
  )
}

export default function SavedPlaces() {
  const { accountId } = useParams()
  const desktop = useDesktopViewport()
  const navigate = useNavigate()
  const [savedIds, setSavedIds] = useState(readSavedPlaces)
  const [bookingPlace, setBookingPlace] = useState<MapPlace>()
  const [removed, setRemoved] = useState<string[]>([])
  const [error, setError] = useState('')
  const shops = useShops()
  const published = !accountId && shops.status === 'ready' ? shops.data
    .filter((shop) => shop.isSaved && !removed.includes(shop.id))
    : []
  const items = accountId ? [] : placesForViewport(desktop).filter(({ id }) => savedIds.includes(id))
  const count = published.length + items.length
  const backTo = accountId ? `/profile/${accountId}` : '/profile'

  async function removeShop(id: string) {
    try {
      await setShopSaved(id, false)
      setRemoved((current) => [...current, id])
      setError('')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể bỏ lưu địa điểm.')
    }
  }

  const content = (
    <>
      <header className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-1 lg:gap-2 lg:px-0 lg:pb-0 lg:pt-0">
        <Link to={backTo} aria-label="Quay lại hồ sơ" className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber lg:size-8">
          <ChevronLeft size={24} />
        </Link>
        <h1 id="saved-places-title" className="text-lg font-bold lg:text-xl">Địa điểm đã lưu{!desktop && ` (${count})`}</h1>
      </header>
      <section aria-labelledby="saved-places-title" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5 lg:mt-4 lg:px-1 lg:pb-6 lg:pt-1">
        <h2 className="sr-only font-bold text-cocoa lg:not-sr-only lg:mb-1 lg:text-base" aria-live="polite">{count} địa điểm yêu thích</h2>
        {!accountId && (error || shops.status === 'error') && <p role="alert" className="text-sm text-booking-danger">
          {error || (shops.status === 'error' ? shops.message : '')}
        </p>}
        {count ? (
          <>
            <p className="text-[13px] text-muted lg:text-xs">Những địa điểm bạn muốn ghé lại cùng bé.</p>
            <ul className="mt-4 grid gap-4 lg:mt-3 lg:grid-cols-2">
              {published.map((shop) => (
                <li key={shop.id} className="min-w-0">
                  <SavedPlaceCard shop={shop} desktop={desktop} onRemove={() => void removeShop(shop.id)} place={{
                    id: shop.id, name: shop.name, description: shop.category ?? '', photos: shop.imageUrl ? [shop.imageUrl] : [],
                    rating: shop.averageRating ?? undefined, reviews: shop.reviewCount, address: shop.address ?? undefined,
                    hours: shop.openingHours ?? undefined, phone: shop.phone ?? undefined,
                  }} />
                </li>
              ))}
              {items.map((place) => (
                <li key={place.id} className="min-w-0">
                  <SavedPlaceCard place={place} desktop={desktop} onRemove={() => setSavedIds(toggleSavedPlace(place.id))} onBook={() => setBookingPlace(place)} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted">
            {accountId ? 'Người dùng này chưa chia sẻ địa điểm đã lưu nào.' : shops.status === 'loading' ? 'Đang tải địa điểm đã lưu…' :
              <>Bạn chưa lưu địa điểm nào. <Link to="/map" className="font-bold text-cocoa underline">Khám phá bản đồ</Link></>}
          </p>
        )}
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
