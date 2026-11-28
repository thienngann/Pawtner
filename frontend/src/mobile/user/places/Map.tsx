import { Bookmark, Funnel, MapPin, Menu, Star } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import mapImage from '../../../assets/map-thu-thiem.png'
import { bookingShops } from '../../../features/booking/bookingShops'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import FilterChip from '../../../shared/ui/FilterChip'
import FilterSheet from '../../shared/ui/FilterSheet'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import PlaceDetails from './PlaceDetails'
import { defaultSavedId, places, placeTypes, readSavedPlaces, toggleSavedPlace } from '../../../features/places/mapPlaces'
import type { MapPlace, PlaceType } from '../../../features/places/mapPlaces'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

const distances = ['0 km', '5 km', '10 km', '20 km', 'Không giới hạn'] as const
type Filters = { types: PlaceType[]; distance: number; rating: number }
type Panel = 'filter' | 'saved'

const initialFilters: Filters = { types: [], distance: 2, rating: 4 }
const resetFilters: Filters = { types: [], distance: 4, rating: 0 }
const distanceLimits = [0, 5, 10, 20, Infinity]
const fullMap = 'col-start-1 row-start-1'
const pinStyle = '[&>circle]:stroke-white'

function MapFilters({ filters, onApply, onClose }: {
  filters: Filters
  onApply: (next: Filters) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(filters)

  function toggleType(type: PlaceType) {
    setDraft((current) => ({
      ...current,
      types: current.types.includes(type)
        ? current.types.filter((selected) => selected !== type)
        : [...current.types, type],
    }))
  }

  return (
    <FilterSheet onClose={onClose} onReset={() => setDraft(resetFilters)} onApply={() => onApply(draft)}>
      <fieldset className="min-w-0">
        <legend className="mb-3 px-4 text-base font-bold">Loại địa điểm</legend>
        <div className="flex gap-4 overflow-x-auto px-3 py-0.5 [scrollbar-width:none]">
          <FilterChip type="checkbox" name="map-place-type" value="all" checked={draft.types.length === 0} onChange={() => setDraft((current) => ({ ...current, types: [] }))}>
            Tất cả
          </FilterChip>
          {placeTypes.map((type) => (
            <FilterChip key={type} type="checkbox" name="map-place-type" value={type} checked={draft.types.includes(type)} onChange={() => toggleType(type)}>
              {type}
            </FilterChip>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0 px-2">
        <legend className="mb-3 px-2 text-base font-bold">Khoảng cách</legend>
        <div className="grid grid-cols-5 gap-1">
          {distances.map((distance, index) => (
            <label key={distance} className="flex min-w-0 cursor-pointer flex-col justify-end gap-1.5">
              <input
                type="radio" name="map-distance" value={index} checked={draft.distance === index}
                onChange={() => setDraft({ ...draft, distance: index })} className="peer sr-only"
              />
              <span className={index === distances.length - 1 ? 'text-[10px] font-bold' : 'text-sm font-semibold'}>{distance}</span>
              <span aria-hidden="true" className={`h-2.5 rounded-pill border border-amber peer-focus-visible:ring-2 peer-focus-visible:ring-cocoa ${index <= draft.distance ? 'bg-amber' : 'bg-auth-tab'}`} />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="px-2">
        <legend className="mb-3 text-base font-bold">Đánh giá tối thiểu</legend>
        <div className="flex pl-1 text-cocoa">
          {[1, 2, 3, 4, 5].map((rating) => (
            <label key={rating} className="cursor-pointer py-0.5">
              <input
                type="radio" name="map-rating" value={rating} aria-label={`${rating} sao`} checked={draft.rating === rating}
                onChange={() => setDraft({ ...draft, rating })} className="peer sr-only"
              />
              <Star size={16} fill={rating <= draft.rating ? 'currentColor' : 'none'} className="peer-focus-visible:outline-amber" aria-hidden="true" />
            </label>
          ))}
        </div>
      </fieldset>
    </FilterSheet>
  )
}

function SavedPlaces({ items, onSelect, onRemove, onSaveDefault, onClose }: {
  items: MapPlace[]
  onSelect: (place: MapPlace) => void
  onRemove: (id: string) => void
  onSaveDefault: () => void
  onClose: () => void
}) {
  return (
    <BottomSheet title="Địa điểm đã lưu" onClose={onClose}>
      <div className="flex min-h-[249px] flex-col gap-3 py-5">
        {items.length === 0 && (
          <div className="flex flex-col items-start gap-3 px-4">
            <p className="text-sm text-muted">Bạn chưa lưu địa điểm nào.</p>
            <Button variant="outline" className="px-4" onClick={onSaveDefault}>
              Lưu {bookingShops.petlovers.name}
            </Button>
          </div>
        )}
        {items.map((place) => (
          <article key={place.id} className="flex items-center gap-3 px-3">
            <button type="button" aria-haspopup="dialog" onClick={() => onSelect(place)} className="flex min-w-0 flex-1 items-center gap-3 rounded-field text-left focus-visible:outline-amber">
              <img src={place.photos[0]} alt="" className="size-[82px] shrink-0 rounded-field object-cover" />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="font-bold">{place.name}</span>
                <span>{place.description}</span>
                {place.rating !== undefined && (
                  <span className="flex items-center gap-1">
                    <Star size={14} className="fill-cocoa text-cocoa" aria-hidden="true" />
                    <strong>{place.rating.toFixed(1)}</strong>
                    <span className="text-muted">({place.reviews})</span>
                  </span>
                )}
              </span>
            </button>
            <button type="button" aria-label={`Bỏ lưu ${place.name}`} onClick={() => onRemove(place.id)} className="grid size-9 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber">
              <Bookmark size={20} fill="currentColor" aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>
    </BottomSheet>
  )
}

export default function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedPlace = places.find(({ id }) => id === searchParams.get('place'))
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [openedDetails, setDetails] = useState<{ place: MapPlace; fromSaved: boolean }>()
  const details = openedDetails ?? (linkedPlace ? { place: linkedPlace, fromSaved: false } : undefined)
  const [savedIds, setSavedIds] = useState(readSavedPlaces)
  const [filters, setFilters] = useState(initialFilters)
  const menuButton = useRef<HTMLButtonElement>(null)
  const keyword = normalizeSearch(query.trim())
  const visiblePlaces = places.filter((place) =>
    normalizeSearch(`${place.name} ${place.description} ${place.type}`).includes(keyword)
    && (filters.types.length === 0 || filters.types.includes(place.type))
    && filters.rating <= (place.rating ?? initialFilters.rating)
    && distanceLimits[filters.distance] >= place.distance,
  )

  function toggleSaved(id: string) {
    setSavedIds(toggleSavedPlace(id))
  }

  function openDetails(place: MapPlace, fromSaved = false) {
    setPanel(null)
    setDetails({ place, fromSaved })
  }

  function openPanel(next: Panel) {
    setMenuOpen(false)
    setPanel(next)
  }

  function closePanel() {
    setPanel(null)
    requestAnimationFrame(() => menuButton.current?.focus())
  }

  return (
    <AuthLayout lockViewport>
      <div
        className="flex min-h-0 flex-1 flex-col bg-white text-black"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            setMenuOpen(false)
            menuButton.current?.focus()
          }
        }}
      >
        <PageHeader title="Bản đồ">
          <div className="flex items-center gap-3">
            <SearchBar value={query} onChange={setQuery} placeholder="Tìm địa điểm" onClear={() => setQuery('')} />
            <button
              ref={menuButton}
              type="button"
              aria-label="Tùy chọn bản đồ"
              aria-expanded={menuOpen}
              aria-controls="map-options"
              onClick={() => setMenuOpen(!menuOpen)}
              className="grid size-[42px] shrink-0 place-items-center rounded-pill bg-search-surface focus-visible:outline-amber"
            >
              <Menu size={26} aria-hidden="true" />
            </button>
          </div>
        </PageHeader>
        <div className="mb-3 mt-3 grid min-h-0 flex-1">
          <section aria-label="Bản đồ khu vực Thủ Thiêm" className={`${fullMap} grid min-h-0 overflow-hidden rounded-field bg-search-surface`}>
            <img src={mapImage} alt="Bản đồ Thủ Thiêm và sông Sài Gòn" className={`${fullMap} h-0 min-h-full w-full object-fill opacity-85`} />
            <div className={`${fullMap} grid grid-cols-[63fr_21fr_16fr] grid-rows-[20fr_10fr_20fr_22fr_10fr_18fr]`}>
              {visiblePlaces.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  aria-label={place.name}
                  aria-haspopup="dialog"
                  onClick={() => openDetails(place)}
                  className={`grid size-11 place-items-center rounded-pill focus-visible:outline-cocoa ${place.pinClass}`}
                >
                  <MapPin size={place.id === 'petlovers' ? 42 : 24} fill="currentColor" className={pinStyle} aria-hidden="true" />
                </button>
              ))}
            </div>
            <a href="https://www.openstreetmap.org/copyright" className={`${fullMap} z-10 self-end justify-self-end bg-white/85 px-1 text-[9px] text-ink underline`}>
              © OpenStreetMap
            </a>
          </section>
          {menuOpen && <button type="button" tabIndex={-1} aria-label="Đóng tùy chọn bản đồ" onClick={() => setMenuOpen(false)} className={`${fullMap} z-10`} />}
          <div id="map-options" hidden={!menuOpen} className={`${fullMap} z-20 mr-3.5 w-[120px] self-start justify-self-end rounded-[20px] bg-white py-1`}>
            <button type="button" aria-haspopup="dialog" onClick={() => openPanel('filter')} className="flex h-[50px] w-full items-center gap-3 rounded-hero px-3 text-sm font-semibold focus-visible:outline-amber">
              <Funnel size={21} fill="currentColor" className="text-search-inactive" aria-hidden="true" />
              Bộ lọc
            </button>
            <button type="button" aria-haspopup="dialog" onClick={() => openPanel('saved')} className="flex h-[50px] w-full items-center gap-3 rounded-hero px-3 text-sm font-semibold focus-visible:outline-amber">
              <Bookmark size={21} fill="currentColor" className="text-search-inactive" aria-hidden="true" />
              Đã lưu
            </button>
          </div>
        </div>
        <HomeNavigation onMap />
      </div>
      {panel === 'filter' && <MapFilters filters={filters} onApply={(next) => { setFilters(next); closePanel() }} onClose={closePanel} />}
      {panel === 'saved' && (
        <SavedPlaces
          items={places.filter(({ id }) => savedIds.includes(id))}
          onSelect={(place) => openDetails(place, true)}
          onRemove={toggleSaved}
          onSaveDefault={() => toggleSaved(defaultSavedId)}
          onClose={closePanel}
        />
      )}
      {details && (
        <PlaceDetails
          place={details.place}
          saved={savedIds.includes(details.place.id)}
          onToggleSave={() => toggleSaved(details.place.id)}
          onClose={() => {
            setDetails(undefined)
            if (linkedPlace) setSearchParams({}, { replace: true })
            if (details.fromSaved) setPanel('saved')
          }}
        />
      )}
    </AuthLayout>
  )
}
