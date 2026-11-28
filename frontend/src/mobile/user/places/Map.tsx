import { BedDouble, Funnel, Heart, Hospital, MapPin, Menu, ShoppingBag, ShowerHead, Star, Stethoscope } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import mapImage from '../../../assets/map-thu-thiem.png'
import desktopMapImage from '../../../assets/map-desktop.png'
import savedThumbnail from '../../../assets/map-saved-thumbnail.png'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import { bookingShops } from '../../../features/booking/bookingShops'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import FilterChip from '../../../shared/ui/FilterChip'
import FilterSheet from '../../shared/ui/FilterSheet'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import PlaceDetails from './PlaceDetails'
import MapViewport from './MapViewport'
import { defaultSavedId, places, readSavedPlaces, toggleSavedPlace } from '../../../features/places/mapPlaces'
import type { MapPlace } from '../../../features/places/mapPlaces'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'

const distances = ['0 km', '5 km', '10 km', '20 km', 'Không giới hạn'] as const
const filterTypes = ['Pet shop', 'Thú y', 'Pet coffee', 'Spa & Grooming', 'Khách sạn thú cưng'] as const
type FilterType = (typeof filterTypes)[number]
type Filters = { types: FilterType[]; distance: number; rating: number }
type Panel = 'filter' | 'saved'

const initialFilters: Filters = { types: [], distance: 2, rating: 4 }
const resetFilters: Filters = { types: [], distance: 4, rating: 0 }
const distanceLimits = [0, 5, 10, 20, Infinity]
const fullMap = 'col-start-1 row-start-1'
const serviceIcons = {
  'Pet shop': ShoppingBag,
  'Thú y': Stethoscope,
  'Spa & Grooming': ShowerHead,
  'Khách sạn thú cưng': BedDouble,
}

const mapSheetClass = '[scrollbar-width:thin] [&_h2]:text-base lg:inset-0 lg:m-auto lg:max-h-[90dvh] lg:max-w-[340px] lg:rounded-hero lg:shadow-xl lg:backdrop:bg-black/20'

function MapFilters({ filters, query, desktop, savedPlaces, onApply, onClose }: {
  filters: Filters
  query: string
  desktop: boolean
  savedPlaces: ReactNode
  onApply: (next: Filters, query: string) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(filters)
  const [draftQuery, setDraftQuery] = useState(query)

  function toggleType(type: FilterType) {
    setDraft((current) => ({
      ...current,
      types: current.types.includes(type)
        ? current.types.filter((selected) => selected !== type)
        : [...current.types, type],
    }))
  }

  return (
    <FilterSheet
      desktop={desktop}
      compact
      className={`${mapSheetClass} max-lg:[&_h2]:text-lg max-lg:[&_legend]:text-[15px] max-lg:[&_form_.desktop-action]:text-xs`}
      onClose={onClose}
      onReset={() => { setDraft(resetFilters); setDraftQuery('') }}
      onApply={() => onApply(draft, draftQuery)}
      afterActions={<>
        <h3 className="mx-4 mt-1 border-t border-auth-line pt-3 text-sm font-bold max-lg:text-[15px]">Địa điểm đã lưu</h3>
        {savedPlaces}
      </>}
    >
      <div className="px-4 max-lg:[&_input]:text-[13px]">
        <SearchBar value={draftQuery} onChange={setDraftQuery} onClear={() => setDraftQuery('')} placeholder="Tìm địa điểm" asField compact />
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-2 px-4 text-sm font-bold">Loại địa điểm</legend>
        <div className="flex flex-wrap gap-1.5 px-3 [&_label]:text-xs [&_label>span]:h-7 [&_label>span]:px-2.5 max-lg:[&_label]:text-[13px]">
          <FilterChip type="checkbox" name="map-place-type" value="all" checked={draft.types.length === 0} onChange={() => setDraft((current) => ({ ...current, types: [] }))}>
            Tất cả
          </FilterChip>
          {filterTypes.map((type) => (
            <FilterChip key={type} type="checkbox" name="map-place-type" value={type} checked={draft.types.includes(type)} onChange={() => toggleType(type)}>
              {type}
            </FilterChip>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0 px-2">
        <legend className="mb-2 px-2 text-sm font-bold">Khoảng cách</legend>
        <div className="grid grid-cols-5 gap-1">
          {distances.map((distance, index) => (
            <label key={distance} className="flex min-w-0 cursor-pointer flex-col justify-end gap-1.5">
              <input
                type="radio" name="map-distance" value={index} checked={draft.distance === index}
                onChange={() => setDraft({ ...draft, distance: index })} className="peer sr-only"
              />
              <span className={index === distances.length - 1 ? 'text-[9px] font-bold max-lg:text-[10px]' : 'text-xs font-semibold max-lg:text-[13px]'}>{distance}</span>
              <span aria-hidden="true" className={`h-2 rounded-pill border border-amber peer-focus-visible:ring-2 peer-focus-visible:ring-cocoa ${index <= draft.distance ? 'bg-amber' : 'bg-auth-tab'}`} />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="px-2">
        <legend className="mb-2 text-sm font-bold">Đánh giá tối thiểu</legend>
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

function SavedPlaceList({ items, onSelect, onRemove, onSaveDefault, enlarged }: {
  items: MapPlace[]
  onSelect: (place: MapPlace) => void
  onRemove: (id: string) => void
  onSaveDefault: () => void
  enlarged: boolean
}) {
  return (
    <div className={`flex flex-col ${enlarged ? 'gap-3 py-4' : 'gap-2.5 py-3'}`}>
      {items.length === 0 && (
        <div className="flex flex-col items-start gap-3 px-4">
          <p className="text-sm text-muted">Bạn chưa lưu địa điểm nào.</p>
          <Button size="compact" variant="outline" className="px-3" onClick={onSaveDefault}>
            Lưu {bookingShops.petlovers.name}
          </Button>
        </div>
      )}
      {items.map((place) => (
        <article key={place.id} className="flex items-center gap-2 px-3">
          <button type="button" onClick={() => onSelect(place)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-field text-left focus-visible:outline-amber">
            <img src={place.id === defaultSavedId ? savedThumbnail : place.photos[0]} alt="" className={`shrink-0 rounded-field object-cover ${enlarged ? 'size-16' : 'size-14'}`} />
            <span className={`flex min-w-0 flex-col gap-0.5 ${enlarged ? 'text-[13px]' : 'text-xs'}`}>
              <span className="font-bold">{place.name}</span>
              <span>{place.description}</span>
              {place.rating !== undefined && (
                <span className="flex items-center gap-1">
                  <Star size={12} className="fill-cocoa text-cocoa" aria-hidden="true" />
                  <strong>{place.rating.toFixed(1)}</strong>
                  <span className="text-muted">({place.reviews})</span>
                </span>
              )}
            </span>
          </button>
          <button type="button" aria-label={`Bỏ lưu ${place.name}`} onClick={() => onRemove(place.id)} className="grid size-9 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber">
            <Heart size={enlarged ? 18 : 16} fill="currentColor" aria-hidden="true" />
          </button>
        </article>
      ))}
    </div>
  )
}

export default function MapPage() {
  const desktop = useDesktopViewport()
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedPlace = places.find(({ id }) => id === searchParams.get('place'))
  const [query, setQuery] = useState('')
  const [focusRequest, setFocusRequest] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [openedDetails, setDetails] = useState<{ place: MapPlace; returnPanel: Panel | null }>()
  const details = openedDetails ?? (linkedPlace ? { place: linkedPlace, returnPanel: null } : undefined)
  const [savedIds, setSavedIds] = useState(readSavedPlaces)
  const [filters, setFilters] = useState(initialFilters)
  const menuButton = useRef<HTMLButtonElement>(null)
  const filterButton = useRef<HTMLButtonElement>(null)
  const savedButton = useRef<HTMLButtonElement>(null)
  const keyword = normalizeSearch(query.trim())
  const visiblePlaces = places.filter((place) =>
    normalizeSearch(`${place.name} ${place.description} ${place.type} ${place.serviceCategory ?? ''} ${place.address ?? ''} ${place.services.map(({ name }) => name).join(' ')}`).includes(keyword)
    && (filters.types.length === 0 || filters.types.includes(place.type)
      || (place.serviceCategory !== undefined && filters.types.includes(place.serviceCategory)))
    && filters.rating <= (place.rating ?? initialFilters.rating)
    && distanceLimits[filters.distance] >= place.distance,
  )
  const showResults = !details && !menuOpen && (Boolean(keyword) || visiblePlaces.length === 0)

  function toggleSaved(id: string) {
    setSavedIds(toggleSavedPlace(id))
  }

  function openDetails(place: MapPlace, returnPanel: Panel | null = null) {
    setPanel(null)
    setDetails({ place, returnPanel })
  }

  function openPanel(next: Panel) {
    setMenuOpen(false)
    setPanel(next)
  }

  function closePanel() {
    setPanel(null)
    requestAnimationFrame(() => (desktop ? (panel === 'saved' ? savedButton : filterButton) : menuButton).current?.focus())
  }

  function closeDetails(outside = false) {
    setDetails(undefined)
    if (linkedPlace) {
      const next = new URLSearchParams(searchParams)
      next.delete('place')
      setSearchParams(next, { replace: true })
    }
    if (!outside && details?.returnPanel) setPanel(details.returnPanel)
  }

  function updateQuery(value: string) {
    setQuery(value)
    if (details) closeDetails(true)
  }

  const searchBar = (
    <SearchBar value={query} onChange={updateQuery} placeholder="Tìm địa điểm" onClear={() => updateQuery('')} compact={desktop}
      onSubmit={(event) => {
        event.preventDefault()
        if (details) closeDetails(true)
        if (keyword && visiblePlaces.length) setFocusRequest((request) => request + 1)
      }}
    />
  )
  const savedPlaces = (
    <SavedPlaceList
      enlarged={!desktop && panel === 'saved'}
      items={places.filter(({ id }) => savedIds.includes(id))}
      onSelect={(place) => openDetails(place, panel)}
      onRemove={toggleSaved}
      onSaveDefault={() => toggleSaved(defaultSavedId)}
    />
  )
  const placeDetails = details && (
    <PlaceDetails
      key={details.place.id}
      desktop={desktop}
      place={details.place}
      saved={savedIds.includes(details.place.id)}
      onToggleSave={() => toggleSaved(details.place.id)}
      onClose={closeDetails}
    />
  )

  const content = (
    <>
      <div
        className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-white text-ink"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            setMenuOpen(false)
            menuButton.current?.focus()
          }
        }}
      >
        {desktop ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[22] flex flex-wrap items-center gap-2 p-3 [&>*]:pointer-events-auto">
            <div className={details || showResults ? 'w-[min(calc(38vw-24px),316px)] shrink-0' : 'w-full max-w-[280px]'}>{searchBar}</div>
            <Button ref={filterButton} size="compact" variant="outline" className="gap-1.5 px-3 shadow-sm" aria-haspopup="dialog" onClick={() => openPanel('filter')}>
              <Funnel size={14} aria-hidden="true" /> Bộ lọc
            </Button>
            <Button ref={savedButton} size="compact" variant="outline" className="gap-1.5 px-3 shadow-sm" aria-haspopup="dialog" onClick={() => openPanel('saved')}>
              <Heart size={14} aria-hidden="true" /> Đã lưu
            </Button>
          </div>
        ) : <PageHeader title="Bản đồ">
          <div className="flex items-center gap-3">
            {searchBar}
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
        </PageHeader>}
        <div className="flex min-h-0 flex-1 flex-col lg:relative lg:flex-row">
          {desktop && placeDetails}
          {showResults && (
            <section aria-label="Kết quả tìm địa điểm" className="order-last max-h-[40%] shrink-0 overflow-y-auto border-t border-auth-line bg-white lg:order-first lg:max-h-none lg:w-[min(38vw,340px)] lg:border-r lg:border-t-0 lg:pt-[60px]">
              <h2 className="px-4 py-3 text-base font-bold">Kết quả tìm kiếm</h2>
              {visiblePlaces.length ? (
                <ul className="divide-y divide-auth-line border-t border-auth-line">
                  {visiblePlaces.map((place) => (
                    <li key={place.id}>
                      <button type="button" onClick={() => openDetails(place)}
                        className="flex w-full items-start gap-3 px-4 py-3 text-left max-lg:hover:bg-post-cream focus-visible:outline-amber">
                        <span className="min-w-0 flex-1 space-y-1 text-xs text-muted">
                          <strong className="block text-sm text-ink">{place.name}</strong>
                          {place.rating !== undefined && (
                            <span className="flex flex-wrap items-center gap-1">
                              <Star size={13} className="fill-cocoa text-cocoa" aria-hidden="true" />
                              {place.rating.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}
                              {place.reviews !== undefined && <span>({place.reviews} đánh giá)</span>}
                            </span>
                          )}
                          <span className="block">{place.description}</span>
                          {place.address && <span className="block">{place.address}</span>}
                          {place.hours && <span className="block">{place.hours}</span>}
                        </span>
                        <img src={place.photos[0]} alt="" className="size-[72px] shrink-0 rounded-field object-cover" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p role="status" className="px-4 pb-4 text-sm text-muted">Không tìm thấy địa điểm phù hợp.</p>}
            </section>
          )}
          <div className="relative my-3 grid min-h-0 min-w-0 flex-1 lg:m-0">
            <MapViewport key={desktop ? 'desktop' : 'mobile'} image={desktop ? desktopMapImage : mapImage} focusRequest={focusRequest}>
              {visiblePlaces.map((place) => {
                const category = place.serviceCategory ?? place.type
                const Icon = place.veterinaryFacility === 'hospital' ? Hospital : serviceIcons[category]
                return (
                  <button
                    key={place.id}
                    type="button"
                    aria-label={place.name}
                    title={`${place.name} · ${place.veterinaryFacility ? place.description : category}`}
                    aria-haspopup={desktop ? undefined : 'dialog'}
                    aria-pressed={details?.place.id === place.id}
                    onClick={() => openDetails(place)}
                    className={`grid size-11 place-items-center text-ink focus-visible:outline-cocoa ${desktop && place.id === 'petlovers'
                      ? 'absolute left-[46.2%] top-[20%] -translate-x-1/2 -translate-y-1/2'
                      : place.pinClass}`}
                  >
                    <span className="pointer-events-none relative grid size-9 place-items-center" aria-hidden="true">
                      <MapPin size={36} className="fill-amber stroke-amber drop-shadow-md [&>circle]:hidden" />
                      <Icon size={16} className="absolute top-[7px]" />
                    </span>
                  </button>
                )
              })}
            </MapViewport>
            {menuOpen && <button type="button" tabIndex={-1} aria-label="Đóng tùy chọn bản đồ" onClick={() => setMenuOpen(false)} className={`${fullMap} z-10`} />}
            <div id="map-options" hidden={!menuOpen} className={`${fullMap} z-20 mr-3.5 w-[120px] self-start justify-self-end rounded-[20px] bg-white py-1`}>
              <button type="button" aria-haspopup="dialog" onClick={() => openPanel('filter')} className="flex h-[50px] w-full items-center gap-3 rounded-hero px-3 text-sm font-semibold focus-visible:outline-amber">
                <Funnel size={21} fill="currentColor" className="text-search-inactive" aria-hidden="true" />
                Bộ lọc
              </button>
              <button type="button" aria-haspopup="dialog" onClick={() => openPanel('saved')} className="flex h-[50px] w-full items-center gap-3 rounded-hero px-3 text-sm font-semibold focus-visible:outline-amber">
                <Heart size={21} fill="currentColor" className="text-search-inactive" aria-hidden="true" />
                Đã lưu
              </button>
            </div>
          </div>
        </div>
        {!desktop && <HomeNavigation onMap />}
      </div>
      {panel === 'filter' && (
        <MapFilters filters={filters} query={query} desktop={desktop} savedPlaces={savedPlaces}
          onApply={(next, nextQuery) => { setFilters(next); updateQuery(nextQuery); closePanel() }} onClose={closePanel} />
      )}
      {panel === 'saved' && (
        <BottomSheet title="Địa điểm đã lưu" desktop={desktop} className={`${mapSheetClass} max-lg:[&_h2]:text-lg lg:top-[5dvh] lg:mt-0`} onClose={closePanel}>{savedPlaces}</BottomSheet>
      )}
      {!desktop && placeDetails}
    </>
  )

  return desktop ? (
    <div className="grid h-dvh grid-cols-[83px_minmax(0,1fr)] overflow-hidden bg-white">
      <DesktopSidebar compact />
      <main className="flex min-h-0 min-w-0">{content}</main>
    </div>
  ) : (
    <AuthLayout lockViewport>{content}</AuthLayout>
  )
}
