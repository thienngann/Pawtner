import { ChevronLeft, ChevronRight, Clock, Heart, Phone, Pin, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import ScheduleBookingDialog from '../booking/ScheduleBookingDialog'
import { places, readSavedPlaces, toggleSavedPlace } from '../../../features/places/mapPlaces'
import type { MapPlace } from '../../../features/places/mapPlaces'
import '../../../desktop/user/desktopProfile.css'

function SavedPlaceCard({ place, onRemove, onBook }: { place: MapPlace; onRemove: () => void; onBook: () => void }) {
  const navigate = useNavigate()
  const { id, name, description, photos, rating, reviews, address, hours, phone } = place
  return (
    <article className="overflow-hidden rounded-hero border border-auth-line bg-white text-ink lg:flex lg:h-full lg:flex-col">
      <div className={`grid gap-2 lg:h-36 lg:shrink-0 ${photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {photos.map((photo) => <img key={photo} src={photo} alt="" className="aspect-square max-h-44 w-full rounded-field object-cover lg:aspect-auto lg:h-full lg:min-h-0 lg:max-h-none" />)}
      </div>
      <div className="flex flex-col gap-3 px-3.5 pb-4 pt-3.5 lg:flex-1 lg:gap-2 lg:px-4 lg:pt-2.5">
        <div className="flex items-start justify-between gap-2 lg:items-center">
          <h3 className="text-[22px] font-bold leading-7 lg:text-base">{name}</h3>
          <button type="button" aria-label={`Bỏ lưu ${name}`} onClick={onRemove} className="grid size-8 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber lg:size-7">
            <Heart size={22} className="lg:size-[18px]" fill="currentColor" aria-hidden="true" />
          </button>
        </div>
        <p className="text-sm text-muted lg:text-xs">{description}</p>
        {rating !== undefined && (
          <div className="flex items-center gap-1.5 text-base text-muted lg:text-xs">
            <span role="img" className="flex text-cocoa lg:text-amber" aria-label={`${rating} sao`}>
              {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} className="lg:size-3.5" fill={star <= Math.round(rating) ? 'currentColor' : 'none'} aria-hidden="true" />)}
            </span>
            {reviews !== undefined && <span>({reviews})</span>}
          </div>
        )}
        {(address || hours || phone) && (
          <ul className="mt-1 space-y-3 text-sm lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-3 lg:gap-y-1.5 lg:space-y-0 lg:text-xs lg:font-medium lg:[&_svg]:size-3.5">
            {address && <li className="lg:flex lg:items-start lg:gap-2"><Pin size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" />{address}</li>}
            {hours && <li className="lg:flex lg:items-start lg:gap-2"><Clock size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" />{hours}</li>}
            {phone && <li className="lg:col-span-2 lg:flex lg:items-center lg:gap-2"><Phone size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" /><a href={`tel:${phone}`}>{phone}</a></li>}
          </ul>
        )}
        <div className="contents lg:mt-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-3 lg:pt-3">
          <div className="mt-1 grid grid-cols-2 gap-2 lg:order-2 lg:mt-0 lg:w-full lg:max-w-64 lg:justify-self-end lg:[&>button.desktop-action]:!min-h-7 lg:[&>button.desktop-action]:!text-[11px]">
            <Button size="large" aria-haspopup="dialog" onClick={onBook}>Đặt lịch</Button>
            <Button size="large" variant="outline" onClick={() => navigate(`/chat/${id}`)}>Liên hệ</Button>
          </div>
          <Link to={`/map?place=${id}`} className="mt-1 flex items-center justify-end gap-1 text-right text-sm font-bold text-cocoa lg:order-1 lg:mt-0 lg:justify-self-start lg:text-left lg:text-xs">
            Xem địa điểm trên bản đồ <ChevronRight size={15} className="shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  )
}

export default function SavedPlaces() {
  const desktop = useDesktopViewport()
  const navigate = useNavigate()
  const [savedIds, setSavedIds] = useState(readSavedPlaces)
  const [bookingPlace, setBookingPlace] = useState<MapPlace>()
  const items = places.filter(({ id }) => savedIds.includes(id))

  const content = (
    <>
      <header className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-1 lg:gap-2 lg:px-0 lg:pb-0 lg:pt-0">
        <Link to="/profile" aria-label="Quay lại hồ sơ" className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber lg:size-8">
          <ChevronLeft size={24} />
        </Link>
        <h1 id="saved-places-title" className="text-xl font-bold">Địa điểm đã lưu{!desktop && ` (${items.length})`}</h1>
      </header>
      <section aria-labelledby="saved-places-title" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5 lg:overflow-visible lg:px-0 lg:pt-8">
        <h2 className="sr-only font-bold text-cocoa lg:not-sr-only lg:mb-1 lg:text-base" aria-live="polite">{items.length} địa điểm yêu thích</h2>
        {items.length ? (
          <>
            <p className="text-[13px] text-muted lg:text-xs">Những địa điểm bạn muốn ghé lại cùng bé.</p>
            <ul className="mt-4 grid gap-4 lg:mt-5 lg:auto-rows-fr lg:grid-cols-2 lg:gap-x-6 lg:gap-y-5">
              {items.map((place) => (
                <li key={place.id} className="min-w-0">
                  <SavedPlaceCard place={place} onRemove={() => setSavedIds(toggleSavedPlace(place.id))} onBook={() => setBookingPlace(place)} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted">Bạn chưa lưu địa điểm nào. <Link to="/map" className="font-bold text-cocoa underline">Khám phá bản đồ</Link></p>
        )}
      </section>
      {bookingPlace && <ScheduleBookingDialog place={bookingPlace} onClose={() => setBookingPlace(undefined)} onBooked={desktop ? () => navigate('/booking') : undefined} />}
    </>
  )

  return desktop ? (
    <div className="desktop-home desktop-profile">
      <DesktopSidebar />
      <main className="desktop-profile-main"><div className="mx-auto max-w-[920px] translate-x-3">{content}</div></main>
    </div>
  ) : <AuthLayout lockViewport>{content}</AuthLayout>
}
