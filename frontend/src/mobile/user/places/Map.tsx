import { Funnel, Heart, Menu, Star } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import mapImage from '../../../assets/map-thu-thiem.png'
import desktopMapImage from '../../../assets/map-desktop.png'
import savedThumbnail from '../../../assets/map-saved-thumbnail.png'
import coffeePin from '../../../assets/map-pins/pet-coffee.svg'
import healthPin from '../../../assets/map-pins/pet-health.svg'
import hotelPin from '../../../assets/map-pins/pet-hotel.svg'
import shopPin from '../../../assets/map-pins/pet-shop.svg'
import spaPin from '../../../assets/map-pins/pet-spa.svg'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import { bookingShops } from '../../../features/booking/bookingShops'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import FilterChip from '../../../shared/ui/FilterChip'
import FilterSheet from '../../shared/ui/FilterSheet'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import OptionsDialog, { optionRowClass } from '../../../shared/ui/OptionsDialog'
import PlaceDetails from './PlaceDetails'
import MapViewport from './MapViewport'
import { defaultSavedId, placesForViewport, readSavedPlaces, toggleSavedPlace } from '../../../features/places/mapPlaces'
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
const placePins = {
  'Pet shop': shopPin,
  'Thú y': healthPin,
  'Pet coffee': coffeePin,
  'Spa & Grooming': spaPin,
  'Khách sạn thú cưng': hotelPin,
} satisfies Record<FilterType, string>

const mapSheetClass = '[scrollbar-width:thin] max-lg:[&_h2]:text-lg'
const desktopMapPanelClass = 'max-h-[calc(100dvh-80px)] rounded-hero border border-auth-line px-1 pb-1 shadow-lg'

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
      nonModal={desktop}
      compact
      className={`${mapSheetClass} ${desktop ? desktopMapPanelClass : 'max-lg:[&_legend]:text-[15px] max-lg:[&_form_.desktop-action]:text-xs'} lg:[&_form]:gap-4 lg:[&_input]:text-sm lg:[&_legend]:text-base`}
      onClose={onClose}
      onReset={() => { setDraft(resetFilters); setDraftQuery('') }}
      onApply={() => onApply(draft, draftQuery)}
      afterActions={<>
        <h3 className="mx-4 mt-1 border-t border-auth-line pt-3 text-[15px] font-bold lg:text-base">Địa điểm đã lưu</h3>
        {savedPlaces}
      </>}
    >
      <div className="px-4 max-lg:[&_input]:text-[13px]">
        <SearchBar value={draftQuery} onChange={setDraftQuery} onClear={() => setDraftQuery('')} placeholder="Tìm địa điểm" asField compact={!desktop} />
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-2 px-4 text-sm font-bold">Loại địa điểm</legend>
        <div className="flex flex-wrap gap-1.5 px-3 [&_label]:text-[13px] [&_label>span]:h-7 [&_label>span]:px-2.5 lg:[&_label>span]:h-8">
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
              <span className={index === distances.length - 1 ? 'text-[10px] font-bold lg:text-xs' : 'text-[13px] font-semibold lg:text-sm'}>{distance}</span>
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
              <Star size={16} fill={rating <= draft.rating ? 'currentColor' : 'none'} className="peer-focus-visible:outline-amber lg:size-5" aria-hidden="true" />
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
            <img src={place.id === defaultSavedId ? savedThumbnail : place.photos[0]} alt="" className={`shrink-0 rounded-field object-cover lg:size-[68px] ${enlarged ? 'size-16' : 'size-14'}`} />
            <span className={`flex min-w-0 flex-col gap-0.5 lg:text-sm ${enlarged ? 'text-[13px]' : 'text-xs'}`}>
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
            <Heart size={enlarged ? 18 : 16} className="lg:size-[18px]" fill="currentColor" aria-hidden="true" />
          </button>
        </article>
      ))}
    </div>
  )
}

export default function MapPage() {
  const desktop = useDesktopViewport()
  const places = placesForViewport(desktop)
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedPlace = places.find(({ id }) => id === searchParams.get('place'))
  const [query, setQuery] = useState('')
  const [focusRequest, setFocusRequest] = useState(0)
  const [menuAnchor, setMenuAnchor] = useState<DOMRect>()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [openedDetails, setDetails] = useState<{ place: MapPlace; returnPanel: Panel | null }>()
  const details = openedDetails && places.some(({ id }) => id === openedDetails.place.id)
    ? openedDetails
    : linkedPlace ? { place: linkedPlace, returnPanel: null } : undefined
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
  const showResults = !details && !menuAnchor && (Boolean(keyword) || visiblePlaces.length === 0)

  function toggleSaved(id: string) {
    setSavedIds(toggleSavedPlace(id))
  }

  function openDetails(place: MapPlace, returnPanel: Panel | null = null) {
    setPanel(null)
    setDetails({ place, returnPanel })
  }

  function openPanel(next: Panel) {
    setMenuAnchor(undefined)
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
    <SearchBar value={query} onChange={updateQuery} placeholder="Tìm địa điểm" onClear={() => updateQuery('')} compact={!desktop}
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
  const mapPanel = panel === 'filter' ? (
    <MapFilters filters={filters} query={query} desktop={desktop} savedPlaces={savedPlaces}
      onApply={(next, nextQuery) => { setFilters(next); updateQuery(nextQuery); closePanel() }} onClose={closePanel} />
  ) : panel === 'saved' ? (
    <BottomSheet title="Địa điểm đã lưu" desktop={desktop} nonModal={desktop}
      className={`${mapSheetClass} ${desktop ? desktopMapPanelClass : ''}`} onClose={closePanel}>
      {savedPlaces}
    </BottomSheet>
  ) : null

  const content = (
    <>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-white text-ink">
        {desktop ? (
          <div className="absolute left-3 top-3 z-[22] flex w-[460px] items-center gap-2 [&>button]:!min-h-10 [&>button]:!px-5 [&>button]:!text-[13px]">
            <div className="min-w-0 flex-1">{searchBar}</div>
            <Button ref={filterButton} size="compact" variant="outline" className="gap-1.5 shadow-sm" aria-haspopup="dialog" aria-expanded={panel === 'filter'} onClick={() => panel === 'filter' ? closePanel() : openPanel('filter')}>
              <Funnel size={16} aria-hidden="true" /> Bộ lọc
            </Button>
            <Button ref={savedButton} size="compact" variant="outline" className="gap-1.5 shadow-sm" aria-haspopup="dialog" aria-expanded={panel === 'saved'} onClick={() => panel === 'saved' ? closePanel() : openPanel('saved')}>
              <Heart size={16} aria-hidden="true" /> Đã lưu
            </Button>
            {mapPanel && <div className="absolute left-0 top-full mt-2 w-[420px]">{mapPanel}</div>}
          </div>
        ) : <PageHeader title="Bản đồ">
          <div className="flex items-center gap-3">
            {searchBar}
            <button
              ref={menuButton}
              type="button"
              aria-label="Tùy chọn bản đồ"
              aria-haspopup="dialog"
              aria-expanded={Boolean(menuAnchor)}
              onClick={(event) => setMenuAnchor(event.currentTarget.getBoundingClientRect())}
              className="relative grid h-[34px] w-[42px] shrink-0 place-items-center before:absolute before:-inset-y-1 before:inset-x-0 focus-visible:outline-amber"
            >
              <Menu size={26} aria-hidden="true" />
            </button>
          </div>
        </PageHeader>}
        <div className="flex min-h-0 flex-1 flex-col lg:relative lg:flex-row">
          {desktop && placeDetails}
          {showResults && (
            <section aria-label="Kết quả tìm địa điểm" className="order-last max-h-[40%] shrink-0 overflow-y-auto border-t border-auth-line bg-white lg:order-first lg:max-h-none lg:w-[min(38vw,370px)] lg:border-r lg:border-t-0 lg:pt-[60px]">
              <h2 className="px-4 py-3 text-base font-bold lg:text-lg">Kết quả tìm kiếm</h2>
              {visiblePlaces.length ? (
                <ul className="divide-y divide-auth-line border-t border-auth-line">
                  {visiblePlaces.map((place) => (
                    <li key={place.id}>
                      <button type="button" onClick={() => openDetails(place)}
                        className="flex w-full items-start gap-3 px-4 py-3 text-left max-lg:hover:bg-post-cream focus-visible:outline-amber lg:gap-4 lg:py-4">
                        <span className="min-w-0 flex-1 space-y-1 text-xs text-muted lg:text-sm">
                          <strong className="block text-sm text-ink lg:text-base">{place.name}</strong>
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
                        <img src={place.photos[0]} alt="" className="size-[72px] shrink-0 rounded-field object-cover lg:size-20" />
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
                    <img src={placePins[category]} alt="" draggable={false} className="pointer-events-none block h-[35px] w-[26px] drop-shadow-md" />
                  </button>
                )
              })}
            </MapViewport>
          </div>
        </div>
        {!desktop && <HomeNavigation onMap />}
      </div>
      {!desktop && menuAnchor && (
        <OptionsDialog label="bản đồ" onClose={() => setMenuAnchor(undefined)}
          className="bottom-auto right-auto w-[216px]"
          style={{
            top: Math.max(8, Math.min(menuAnchor.bottom + 8, window.innerHeight - 124)),
            left: `clamp(8px, calc(${menuAnchor.right}px - 216px), calc(100% - 224px))`,
          }}
        >
          <button type="button" aria-haspopup="dialog" onClick={() => openPanel('filter')} className={optionRowClass}>
            <Funnel size={16} className="shrink-0" aria-hidden="true" />
            Bộ lọc
          </button>
          <button type="button" aria-haspopup="dialog" onClick={() => openPanel('saved')} className={optionRowClass}>
            <Heart size={16} className="shrink-0" aria-hidden="true" />
            Đã lưu
          </button>
        </OptionsDialog>
      )}
      {!desktop && mapPanel}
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
