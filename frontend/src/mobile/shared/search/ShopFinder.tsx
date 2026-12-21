import { accountLocale, uiText } from '../../../features/settings/accountLanguage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LocateFixed, Search, SlidersHorizontal } from 'lucide-react'
import { findShops, getShopSearchOptions, type ShopSearchItem } from '../../../features/search/searchApi'
import { shopDetailsPath } from '../../../features/shops/shopApi'
import { PlaceSaveButton } from '../profile/SavedPlaceList'
import { useSavedPlaces } from '../../../features/places/savedPlaces'
import BottomSheet from '../ui/BottomSheet'

export default function ShopFinder({ initialName = '', desktop }: { initialName?: string; desktop: boolean }) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
      className="inline-flex items-center gap-2 rounded-pill border border-auth-line bg-white px-4 py-2 text-sm font-semibold text-cocoa">
      <Search size={16} aria-hidden="true" /> {uiText('Tìm cửa hàng')}</button>
    {open && <ShopSearchDialog initialName={initialName} desktop={desktop} onClose={() => setOpen(false)} />}
  </>
}

function ShopSearchDialog({ initialName, desktop, onClose }: { initialName: string; desktop: boolean; onClose: () => void }) {
  const savedPlaces = useSavedPlaces()
  const [name, setName] = useState(initialName)
  const [shopType, setShopType] = useState('')
  const [species, setSpecies] = useState('')
  const [draftFilters, setDraftFilters] = useState<{ shopType: string; species: string } | null>(null)
  const [page, setPage] = useState(0)
  const [options, setOptions] = useState<{ shopTypes: string[]; species: string[] }>()
  const [optionsError, setOptionsError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [coords, setCoords] = useState<GeolocationCoordinates>()
  const [locationStatus, setLocationStatus] = useState('')
  const mounted = useRef(false)
  const locating = useRef(false)
  const locate = useCallback(() => {
    if (locating.current || !navigator.geolocation) return
    locating.current = true
    setLocationStatus('Đang lấy vị trí…')
    navigator.geolocation.getCurrentPosition(({ coords: position }) => {
      locating.current = false
      if (!mounted.current) return
      setCoords(position)
      setPage(0)
      setLocationStatus('')
    }, () => {
      locating.current = false
      if (mounted.current) setLocationStatus('Chưa lấy được vị trí. Bạn vẫn có thể tìm cửa hàng.')
    }, { maximumAge: 60000, timeout: 10000 })
  }, [])

  useEffect(() => {
    mounted.current = true
    let active = true
    navigator.permissions?.query({ name: 'geolocation' }).then(permission => {
      if (active && permission.state === 'granted') locate()
    }).catch(() => {})
    return () => { active = false; mounted.current = false }
  }, [locate])

  useEffect(() => {
    const controller = new AbortController()
    getShopSearchOptions(controller.signal).then(value => {
      if (!controller.signal.aborted) { setOptions(value); setOptionsError(false) }
    }).catch(() => { if (!controller.signal.aborted) setOptionsError(true) })
    return () => controller.abort()
  }, [attempt])

  const params = new URLSearchParams({ page: String(page), size: '20' })
  if (name.trim()) params.set('name', name.trim())
  if (shopType) params.set('shopType', shopType)
  if (species) params.set('species', species)
  if (coords) {
    params.set('lat', String(coords.latitude))
    params.set('lng', String(coords.longitude))
    params.set('sort', 'nearest')
  }
  const key = params.toString()
  const [response, setResponse] = useState<{ key: string; items: ShopSearchItem[]; hasMore: boolean; error?: boolean }>()
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      findShops(new URLSearchParams(key), controller.signal).then(result => {
        if (!controller.signal.aborted) setResponse({ key, ...result })
      }).catch(() => {
        if (!controller.signal.aborted) setResponse({ key, items: [], hasMore: false, error: true })
      })
    }, 200)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [key, attempt])

  const result = response?.key === key ? response : undefined
  const field = 'w-full rounded-field border border-auth-line bg-white px-3 py-2 text-sm'
  return <BottomSheet title={uiText('Tìm cửa hàng')} desktop={desktop} onClose={onClose}
    className="lg:inset-0 lg:my-auto lg:h-fit lg:max-w-lg lg:rounded-2xl">
    <div className="grid gap-3 px-4 pb-5">
      <label className="grid gap-1 text-sm font-semibold">{uiText('Tên cửa hàng')}<input type="search" value={name} onChange={e => { setName(e.target.value); setPage(0) }} className={field} />
      </label>
      <button type="button" aria-expanded={draftFilters !== null}
        onClick={() => setDraftFilters(draftFilters ? null : { shopType, species })}
        className="flex w-fit items-center gap-2 rounded-pill border border-auth-line px-3 py-1.5 text-sm font-semibold">
        <SlidersHorizontal size={16} aria-hidden="true" /> {uiText('Bộ lọc')}{(shopType || species) && <span>({Number(Boolean(shopType)) + Number(Boolean(species))})</span>}
      </button>
      {draftFilters && <fieldset className="grid grid-cols-2 gap-3 rounded-field border border-auth-line p-3">
        <legend className="sr-only">{uiText('Bộ lọc cửa hàng')}</legend>
        <label className="grid gap-1 text-sm font-semibold">{uiText('Loại cửa hàng')}<select className={field} value={draftFilters.shopType} onChange={e => setDraftFilters({ ...draftFilters, shopType: e.target.value })}>
            <option value="">{uiText('Tất cả')}</option>{options?.shopTypes.map(type => <option key={type} value={type}>{uiText(type)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">{uiText('Thú cưng')}<select className={field} value={draftFilters.species} onChange={e => setDraftFilters({ ...draftFilters, species: e.target.value })}>
            <option value="">{uiText('Tất cả')}</option>{options?.species.map(pet => <option value={pet} key={pet}>{uiText(({ cat: 'Mèo', dog: 'Chó' } as Record<string, string>)[pet.toLowerCase()] ?? pet)}</option>)}
          </select>
        </label>
        <div className="col-span-2 flex justify-end gap-3 text-sm font-semibold">
          <button type="button" onClick={() => setDraftFilters({ shopType: '', species: '' })}>{uiText('Đặt lại')}</button>
          <button type="button" className="rounded-pill bg-amber px-4 py-2" onClick={() => {
            setShopType(draftFilters.shopType)
            setSpecies(draftFilters.species)
            setPage(0)
            setDraftFilters(null)
          }}>{uiText('Áp dụng')}</button>
        </div>
      </fieldset>}
      {!coords && navigator.geolocation && <button type="button" onClick={locate} className="flex items-center gap-2 text-sm font-semibold text-cocoa">
        <LocateFixed size={16} /> {uiText('Dùng vị trí của tôi')}</button>}
      {locationStatus && <p role="status" className="text-sm">{locationStatus}</p>}
      {(optionsError || result?.error) && <p role="alert" className="text-sm">
        {result?.error ? uiText('Không tải được kết quả.') : uiText('Không tải được bộ lọc.')}{' '}
        <button type="button" className="underline" onClick={() => setAttempt(n => n + 1)}>{uiText('Thử lại')}</button>
      </p>}
      {!result && <p role="status">{uiText('Đang tìm cửa hàng…')}</p>}
      {result && !result.error && !result.items.length && <p role="status">{uiText('Không tìm thấy cửa hàng phù hợp.')}</p>}
      {result && result.items.length > 0 && <ul className="divide-y divide-auth-line">
        {result.items.map(shop => <li key={shop.id} className="flex items-center justify-between gap-3">
          <Link to={shopDetailsPath(shop.id)} onClick={onClose} className="block py-3">
            <strong>{shop.name}</strong>
            {shop.address && <p className="text-sm text-muted">{shop.address}</p>}
            {coords && shop.distanceKm != null && <p className="text-sm text-cocoa">{uiText('Cách bạn ')}{shop.distanceKm.toLocaleString(accountLocale(), { maximumFractionDigits: 2 })} km</p>}
          </Link>
          <PlaceSaveButton id={shop.id} name={shop.name}
            saved={savedPlaces.items && !savedPlaces.loading ? savedPlaces.items.some(item => item.shopId === shop.id) : undefined} />
        </li>)}
      </ul>}
      {(page > 0 || result?.hasMore) && <nav aria-label={uiText('Trang kết quả cửa hàng')} className="flex justify-between">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>{uiText('Trang trước')}</button>
        <span>{uiText('Trang')} {page + 1}</span>
        <button disabled={!result?.hasMore} onClick={() => setPage(page + 1)}>{uiText('Trang sau')}</button>
      </nav>}
    </div>
  </BottomSheet>
}
