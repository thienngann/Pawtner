import { useSavedPlaces } from '../../../features/places/savedPlaces'
import ShopFinder from '../../shared/search/ShopFinder'
import { ChevronDown, ChevronUp, Funnel, Heart, LocateFixed, Menu, Star } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import { useAuthSession } from '../../../features/auth/authSession'
import VietmapCanvas from '../../../features/places/VietmapCanvas'
import { getShopMapPin, getShopMapType, shopMapTypes, type ShopMapType } from '../../../features/places/shopMapPins'
import { defaultMapCenter, vietmapTileKey } from '../../../features/places/vietmapConfig'
import { getShops, setShopSaved, type ShopSummary } from '../../../features/shops/shopApi'
import { useShopRequest } from '../../../features/shops/useShopRequest'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import FilterChip from '../../../shared/ui/FilterChip'
import FilterSheet from '../../shared/ui/FilterSheet'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import PlaceDetails from './PlaceDetails'

const distances = ['1 km', '5 km', '10 km', '20 km', 'Không giới hạn'] as const
type Filters = { types: ShopMapType[]; distance: number; rating: number }
type Panel = 'filter' | 'saved'

const initialFilters: Filters = { types: [], distance: 4, rating: 0 }
const resetFilters = initialFilters
const distanceLimits = [1, 5, 10, 20, Infinity]

const mapSheetClass = '[scrollbar-width:thin] max-lg:[&_h2]:text-lg'
const desktopMapPanelClass = 'max-h-[calc(100dvh-80px)] rounded-hero border border-auth-line px-1 pb-1 shadow-lg'

function MapFilters({ filters, query, desktop, savedPlaces, usingUserLocation, locationStatus, onLocate, onApply, onClose }: {
  filters: Filters
  query: string
  desktop: boolean
  savedPlaces: ReactNode
  usingUserLocation: boolean
  locationStatus: string
  onLocate: () => void
  onApply: (next: Filters, query: string) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(filters)
  const [draftQuery, setDraftQuery] = useState(query)

  function toggleType(type: ShopMapType) {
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
          {shopMapTypes.map((type) => (
            <FilterChip key={type} type="checkbox" name="map-place-type" value={type} checked={draft.types.includes(type)} onChange={() => toggleType(type)}>
              {type}
            </FilterChip>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0 px-2">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-2">
          <legend className="text-sm font-bold">Khoảng cách {usingUserLocation ? '(từ vị trí của bạn)' : '(từ trung tâm TP.HCM)'}</legend>
          {!usingUserLocation && navigator.geolocation && (
            <button type="button" onClick={onLocate} className="inline-flex items-center gap-1 text-xs font-bold text-cocoa hover:underline">
              <LocateFixed size={13} aria-hidden="true" /> Vị trí của tôi
            </button>
          )}
        </div>
        {locationStatus && <p role="status" className="mb-2 px-2 text-xs text-muted">{locationStatus}</p>}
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

function coordinates(shop: ShopSummary) {
  return shop.latitude !== null && shop.longitude !== null ? { lat: shop.latitude, lng: shop.longitude } : undefined
}

function distanceFromOrigin(shop: ShopSummary, origin: { lat: number; lng: number }) {
  const point = coordinates(shop)
  if (!point) return Infinity
  const rad = Math.PI / 180
  const a = Math.sin((point.lat - origin.lat) * rad / 2) ** 2
    + Math.cos(point.lat * rad) * Math.cos(origin.lat * rad) * Math.sin((point.lng - origin.lng) * rad / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(a, 1)))
}

function MapShopList({ shops, onSelect, onRemove }: {
  shops: ShopSummary[]
  onSelect: (shop: ShopSummary) => void
  onRemove?: (shop: ShopSummary) => void
}) {
  return shops.length === 0 ? <p role="status" className="px-4 py-3 text-sm text-muted">
    {onRemove ? 'Bạn chưa lưu địa điểm nào.' : 'Không tìm thấy địa điểm phù hợp.'}
  </p> : <ul className="divide-y divide-auth-line border-t border-auth-line">
    {shops.map((shop) => <li key={shop.id} className="flex items-center">
      <button type="button" onClick={() => onSelect(shop)} className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-auth-cream/40 active:bg-auth-cream/70 focus-visible:outline-amber">
        <span className="min-w-0 flex-1 text-xs text-muted">
          <strong className="block break-words text-sm text-ink">{shop.name}</strong>
          {shop.address && <span className="block break-words">{shop.address}</span>}
          {shop.averageRating !== null && <span className="mt-1 flex items-center gap-1">
            <Star size={13} className="fill-cocoa text-cocoa" aria-hidden="true" />{shop.averageRating.toLocaleString('vi-VN')} ({shop.reviewCount})
          </span>}
        </span>
        {shop.imageUrl && <img src={shop.imageUrl} alt="" className="size-[72px] shrink-0 rounded-xl object-cover" />}
      </button>
      {onRemove && <button type="button" aria-label={`Bỏ lưu ${shop.name}`} className="mr-2 grid size-9 place-items-center rounded-full text-cocoa transition-colors hover:bg-auth-cream active:scale-95" onClick={() => onRemove(shop)}>
        <Heart size={17} fill="currentColor" aria-hidden="true" />
      </button>}
    </li>)}
    </ul>
}

export default function MapPage() {
  const session = useAuthSession()
  return <ShopMap key={session?.user.id ?? 'guest'} user={session?.user.id} />
}

function ShopMap({ user }: { user?: string }) {
  const desktop = useDesktopViewport()
  const request = useShopRequest(getShops)
  const shops = request.status === 'ready' ? request.data : []
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [focusRequest, setFocusRequest] = useState(0)
  const [menu, setMenu] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [filters, setFilters] = useState(initialFilters)
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>()
  const [locationStatus, setLocationStatus] = useState('')
  const mountedRef = useRef(true)
  const locatingRef = useRef(false)
  const locateUser = useCallback(() => {
    if (locatingRef.current || !navigator.geolocation) return
    locatingRef.current = true
    setLocationStatus('Đang lấy vị trí…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      locatingRef.current = false
      if (!mountedRef.current) return
      setUserCoords({ lat: coords.latitude, lng: coords.longitude })
      setLocationStatus('')
    }, () => {
      locatingRef.current = false
      if (mountedRef.current) setLocationStatus('Không thể lấy vị trí. Đang đo từ trung tâm TP.HCM.')
    }, { maximumAge: 60_000, timeout: 10_000 })
  }, [])
  useEffect(() => {
    mountedRef.current = true
    navigator.permissions?.query({ name: 'geolocation' }).then((perm) => {
      if (mountedRef.current && perm.state === 'granted') locateUser()
    }).catch(() => {})
    return () => { mountedRef.current = false }
  }, [locateUser])
  const saved = useSavedPlaces()
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [resultsSnap, setResultsSnap] = useState<'peek' | 'half' | 'full'>('half')
  const [resultsDragHeight, setResultsDragHeight] = useState<number>()
  const mapAreaRef = useRef<HTMLDivElement>(null)
  const resultsRef = useRef<HTMLElement>(null)
  const resultsDrag = useRef<{ y: number; height: number; max: number } | null>(null)
  const suppressResultsToggle = useRef(false)
  const hasActiveFilters = filters.types.length > 0 || filters.distance !== 4 || filters.rating > 0
  const selected = shops.find(({ id }) => id === params.get('place'))
  const keyword = normalizeSearch(query.trim())
  const distanceOrigin = userCoords ?? defaultMapCenter
  const visible = shops.filter((shop) =>
    normalizeSearch(`${shop.name} ${shop.address ?? ''} ${shop.category ?? ''} ${shop.description ?? ''}`).includes(keyword)
    && (!filters.types.length || filters.types.includes(getShopMapType(shop.category)))
    && (filters.rating === 0 || (shop.averageRating ?? 0) >= filters.rating)
    && (filters.distance === 4 || distanceFromOrigin(shop, distanceOrigin) <= distanceLimits[filters.distance]),
  )
  const isSaved = (shop: ShopSummary) => saved.items ? saved.items.some(item => item.shopId === shop.id) : shop.isSaved
  const points = visible.flatMap((shop) => {
    const point = coordinates(shop)
    return point ? [{ ...point, id: shop.id, name: shop.name, image: getShopMapPin(shop.category), selected: selected?.id === shop.id }] : []
  })

  function select(shop?: ShopSummary) {
    const next = new URLSearchParams(params)
    if (shop) next.set('place', shop.id)
    else next.delete('place')
    setParams(next, { replace: true })
  }

  function search(value: string) {
    setQuery(value)
    if (selected) select()
  }

  async function toggleSave(shop: ShopSummary) {
    if (!user || saving) return
    const next = !isSaved(shop)
    setSaving(true)
    setSaveError('')
    try {
      await setShopSaved(shop.id, next)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Không thể cập nhật địa điểm đã lưu.')
    } finally {
      setSaving(false)
    }
  }

  const savedPlaces = user ? <MapShopList shops={shops.filter(isSaved)} onSelect={(shop) => { select(shop); setPanel(null) }} onRemove={(shop) => void toggleSave(shop)} />
    : <p className="px-4 py-3 text-sm text-muted">Đăng nhập để lưu địa điểm.</p>
  const searchBar = <><SearchBar value={query} onChange={search} placeholder="Tìm địa điểm" onClear={() => search('')} compact={!desktop}
    onSubmit={(event) => { event.preventDefault(); setFocusRequest((current) => current + 1) }} /><ShopFinder initialName={query} desktop={desktop} /></>
  const controls = <>
    <Button size="compact" variant="outline"
      className={`gap-1.5 px-3.5 shadow-sm ${panel === 'filter' || hasActiveFilters ? '!border-amber !bg-auth-cream !text-cocoa' : ''}`}
      aria-expanded={panel === 'filter'} onClick={() => setPanel(panel === 'filter' ? null : 'filter')}>
      <Funnel size={15} aria-hidden="true" />
      <span>Bộ lọc</span>
      {hasActiveFilters && <span aria-hidden="true" className="size-1.5 rounded-full bg-amber" />}
    </Button>
    <Button size="compact" variant="outline"
      className={`gap-1.5 px-3.5 shadow-sm ${panel === 'saved' ? '!border-amber !bg-auth-cream !text-cocoa' : ''}`}
      aria-expanded={panel === 'saved'} onClick={() => setPanel(panel === 'saved' ? null : 'saved')}>
      <Heart size={15} fill={panel === 'saved' ? 'currentColor' : 'none'} aria-hidden="true" />
      <span>Đã lưu</span>
    </Button>
  </>
  const panelContent = panel === 'filter' ? <MapFilters filters={filters} query={query} desktop={desktop} savedPlaces={savedPlaces}
    usingUserLocation={Boolean(userCoords)} locationStatus={locationStatus} onLocate={locateUser}
    onApply={(next, nextQuery) => { setFilters(next); search(nextQuery); setPanel(null); setFocusRequest((current) => current + 1) }}
    onClose={() => setPanel(null)} /> : panel === 'saved' ? <BottomSheet title="Địa điểm đã lưu" desktop={desktop} nonModal={desktop}
    className={desktop ? 'rounded-hero' : undefined} onClose={() => setPanel(null)}>
      {savedPlaces}{saveError && <p role="alert" className="p-2 text-sm text-booking-danger">{saveError}</p>}
    </BottomSheet> : null

  function cycleResultsSnap() {
    setResultsSnap((current) => current === 'peek' ? 'half' : current === 'half' ? 'full' : 'half')
  }

  function startResultsDrag(event: PointerEvent<HTMLButtonElement>) {
    if (desktop || !event.isPrimary || event.button !== 0 || !resultsRef.current) return
    suppressResultsToggle.current = false
    const containerHeight = mapAreaRef.current?.clientHeight ?? window.innerHeight * 0.72
    resultsDrag.current = {
      y: event.clientY,
      height: resultsRef.current.offsetHeight,
      max: Math.max(240, Math.round(containerHeight * 0.88)),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveResultsDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!resultsDrag.current) return
    const { y, height, max } = resultsDrag.current
    const delta = y - event.clientY
    if (Math.abs(delta) >= 6) suppressResultsToggle.current = true
    setResultsDragHeight(Math.max(96, Math.min(max, height + delta)))
  }

  function finishResultsDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!resultsDrag.current) return
    const { y, height, max } = resultsDrag.current
    const delta = y - event.clientY
    const finalHeight = Math.max(96, Math.min(max, height + delta))
    resultsDrag.current = null
    setResultsDragHeight(undefined)
    if (Math.abs(delta) < 20) return
    suppressResultsToggle.current = true
    const ratio = finalHeight / max
    if (delta > 0) {
      setResultsSnap(ratio > 0.65 ? 'full' : 'half')
    } else {
      setResultsSnap(ratio < 0.36 ? 'peek' : 'half')
    }
  }

  const mobileResultsHeight = resultsDragHeight ?? (resultsSnap === 'peek' ? 104 : resultsSnap === 'full' ? '85%' : '42%')

  const content = <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-white text-ink lg:[--map-details-width:465px]">
    {desktop ? <div className="absolute left-3 top-3 z-[22] flex w-[460px] items-center gap-2">
      <div className="min-w-0 flex-1">{searchBar}</div>{controls}
      {panelContent && <div className={`absolute left-0 top-full mt-2 ${panel === 'saved' ? 'w-[calc(var(--map-details-width)-1.5rem)]' : 'w-[420px]'}`}>{panelContent}</div>}
    </div> : <PageHeader title="Bản đồ"><div className="flex items-center gap-2 pb-2">{searchBar}
      <button type="button" aria-label="Tùy chọn bản đồ" aria-expanded={menu} onClick={() => setMenu(!menu)}
        className={`relative grid size-10 shrink-0 place-items-center rounded-full border transition-all duration-150 active:scale-95 focus-visible:outline-amber ${menu || hasActiveFilters ? 'border-amber bg-auth-cream text-cocoa' : 'border-auth-line bg-white text-ink hover:bg-search-surface'}`}>
        <Menu size={20} aria-hidden="true" />
        {hasActiveFilters && <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-amber" />}
      </button>
    </div>{menu && <div className="flex flex-wrap gap-2 pb-2 pt-0.5">{controls}</div>}</PageHeader>}

    <div ref={mapAreaRef} className="flex min-h-0 flex-1 flex-col lg:relative lg:flex-row">
      {selected && <PlaceDetails key={selected.id} shop={selected} desktop={desktop} saved={isSaved(selected)} saving={saving} saveError={saveError}
        onToggleSave={user ? () => void toggleSave(selected) : undefined} onClose={() => select()} />}
      {!selected && (Boolean(keyword) || !vietmapTileKey || !points.length || request.status !== 'ready') &&
        <section
          ref={resultsRef}
          aria-label="Kết quả tìm địa điểm"
          style={desktop ? undefined : { height: mobileResultsHeight }}
          className={`order-last flex shrink-0 flex-col bg-white lg:order-first lg:h-auto lg:w-[min(38vw,370px)] lg:border-r lg:border-t-0 lg:pt-[60px] ${desktop ? '' : `rounded-t-[24px] border-t border-auth-line shadow-[0_-8px_24px_rgba(0,0,0,0.06)] ${resultsDragHeight === undefined ? 'transition-[height] duration-300 ease-out motion-reduce:transition-none' : 'transition-none'}`}`}
        >
          {!desktop && (
            <button
              type="button"
              aria-label={resultsSnap === 'full' ? 'Thu gọn kết quả tìm kiếm' : 'Kéo hoặc nhấn để đổi chiều cao kết quả tìm kiếm'}
              aria-expanded={resultsSnap === 'full'}
              onClick={(event) => {
                if (event.detail === 0 || !suppressResultsToggle.current) cycleResultsSnap()
              }}
              onPointerDown={startResultsDrag}
              onPointerMove={moveResultsDrag}
              onPointerUp={finishResultsDrag}
              onPointerCancel={() => { resultsDrag.current = null; setResultsDragHeight(undefined) }}
              className="group grid h-7 w-full shrink-0 touch-none cursor-ns-resize place-items-center focus-visible:outline-amber"
            >
              <span aria-hidden="true" className="h-1.5 w-11 rounded-pill bg-black/15 transition-colors group-hover:bg-black/25" />
            </button>
          )}
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2.5 pt-1 lg:py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold">Kết quả tìm kiếm</h2>
              {request.status === 'ready' && (
                <span className="rounded-pill bg-auth-cream px-2 py-0.5 text-xs font-bold text-cocoa tabular-nums">
                  {visible.length}
                </span>
              )}
            </div>
            {!desktop && (
              <button
                type="button"
                aria-label={resultsSnap === 'full' ? 'Thu gọn danh sách' : 'Mở rộng danh sách'}
                onClick={cycleResultsSnap}
                className="grid size-8 place-items-center rounded-full border border-auth-line bg-white text-cocoa transition-all hover:bg-auth-cream active:scale-95 focus-visible:outline-amber"
              >
                {resultsSnap === 'full' ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
              </button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {request.status === 'loading' ? <p role="status" className="p-4 text-sm">Đang tải cửa hàng…</p> :
              request.status === 'error' ? <p role="alert" className="p-4 text-sm">{request.message}</p> :
                !shops.length ? <p role="status" className="px-4 py-3 text-sm text-muted">Chưa có cửa hàng công khai.</p> :
                  <MapShopList shops={visible} onSelect={select} />}
          </div>
        </section>}
      <VietmapCanvas points={points} center={selected && coordinates(selected)} focus={focusRequest} hideBasePlaces
        onPointClick={(id) => select(shops.find((shop) => shop.id === id))} className="min-h-16 flex-1 lg:rounded-none" />
    </div>
    {!desktop && panelContent}
    {!desktop && user && <HomeNavigation onMap />}
  </div>

  return desktop ? <div className={`grid h-dvh overflow-hidden bg-white ${user ? 'grid-cols-[83px_minmax(0,1fr)]' : ''}`}>
    {user && <DesktopSidebar compact />}<main className="flex min-h-0 min-w-0">{content}</main>
  </div> : <AuthLayout lockViewport>{content}</AuthLayout>
}
