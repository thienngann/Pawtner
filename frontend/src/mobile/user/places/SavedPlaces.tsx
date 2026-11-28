import { ChevronLeft, ChevronRight, Heart, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import ScheduleBookingDialog from '../booking/ScheduleBookingDialog'
import { places, readSavedPlaces, toggleSavedPlace } from '../../../features/places/mapPlaces'
import type { MapPlace } from '../../../features/places/mapPlaces'

function SavedPlaceCard({ place, onRemove, onBook }: { place: MapPlace; onRemove: () => void; onBook: () => void }) {
  const navigate = useNavigate()
  const { id, name, description, photos, rating, reviews, address, hours, phone } = place
  return (
    <article className="overflow-hidden rounded-hero border border-auth-line text-ink">
      <div className={`grid gap-2 ${photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {photos.map((photo) => <img key={photo} src={photo} alt="" className="aspect-square max-h-44 w-full rounded-field object-cover" />)}
      </div>
      <div className="flex flex-col gap-3 px-3.5 pb-4 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[22px] font-bold leading-7">{name}</h3>
          <button type="button" aria-label={`Bỏ lưu ${name}`} onClick={onRemove} className="grid size-8 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber">
            <Heart size={22} fill="currentColor" aria-hidden="true" />
          </button>
        </div>
        <p className="text-sm text-muted">{description}</p>
        {rating !== undefined && (
          <div className="flex items-center gap-1.5 text-base text-muted">
            <span className="flex text-cocoa" aria-label={`${rating} sao`}>
              {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} fill={star <= Math.round(rating) ? 'currentColor' : 'none'} aria-hidden="true" />)}
            </span>
            {reviews !== undefined && <span>({reviews})</span>}
          </div>
        )}
        {(address || hours || phone) && (
          <ul className="mt-1 space-y-3 text-sm">
            {address && <li>{address}</li>}
            {hours && <li>{hours}</li>}
            {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
          </ul>
        )}
        <div className="mt-1 grid grid-cols-2 gap-2">
          <Button size="large" aria-haspopup="dialog" onClick={onBook}>Đặt lịch</Button>
          <Button size="large" variant="outline" onClick={() => navigate(`/chat/${id}`)}>Liên hệ</Button>
        </div>
        <Link to={`/map?place=${id}`} className="mt-1 flex items-center justify-end gap-1 text-right text-sm font-bold text-cocoa">
          Xem địa điểm trên bản đồ <ChevronRight size={15} className="shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}

export default function SavedPlaces() {
  const [savedIds, setSavedIds] = useState(readSavedPlaces)
  const [bookingPlace, setBookingPlace] = useState<MapPlace>()
  const items = places.filter(({ id }) => savedIds.includes(id))

  return (
    <AuthLayout lockViewport>
      <header className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-1">
        <Link to="/profile" aria-label="Quay lại hồ sơ" className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber">
          <ChevronLeft size={24} />
        </Link>
        <h1 id="saved-places-title" className="text-xl font-bold">Địa điểm đã lưu ({items.length})</h1>
      </header>
      <section aria-labelledby="saved-places-title" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5">
        <p className="text-[13px] text-muted">Những địa điểm bạn muốn ghé lại cùng bé.</p>
        <ul className="mt-4 flex flex-col gap-4">
          {items.map((place) => (
            <li key={place.id}>
              <SavedPlaceCard place={place} onRemove={() => setSavedIds(toggleSavedPlace(place.id))} onBook={() => setBookingPlace(place)} />
            </li>
          ))}
        </ul>
      </section>
      {bookingPlace && <ScheduleBookingDialog place={bookingPlace} onClose={() => setBookingPlace(undefined)} />}
    </AuthLayout>
  )
}
