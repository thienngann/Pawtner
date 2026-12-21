import { uiText } from '../settings/accountLanguage'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { shopRequest, type Coordinates } from '../profile/shop/shopRegistration'
import VietmapCanvas from './VietmapCanvas'

type Location = Coordinates & { address: string }
type Suggestion = { refId: string; display: string }
const endpoint = (kind: string, values: Record<string, string>) => `/vietmap/${kind}?${new URLSearchParams(values)}`

export default function ShopLocationPicker({ address, location, onChange }: {
  address: string
  location?: Coordinates
  onChange: (address: string, location?: Coordinates) => void
}) {
  const id = useId()
  const [searching, setSearching] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [status, setStatus] = useState('')
  const request = useRef<AbortController | null>(null)
  const lat = location?.lat
  const lng = location?.lng
  const points = useMemo(() => lat === undefined || lng === undefined ? [] : [{ lat, lng, id: 'shop' }], [lat, lng])

  useEffect(() => {
    if (!searching || address.trim().length < 2) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void shopRequest<Suggestion[]>(endpoint('autocomplete', { text: address.trim() }), { signal: controller.signal })
        .then((items) => {
          setSuggestions(items)
          setStatus(items.length ? '' : 'Không tìm thấy gợi ý địa chỉ.')
        }).catch((error: Error) => { if (!controller.signal.aborted) setStatus(error.message) })
    }, 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [address, searching])

  useEffect(() => () => request.current?.abort(), [])

  async function lookup(kind: 'place' | 'reverse', values: Record<string, string>, fallbackAddress: string, point?: Coordinates) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setSearching(false)
    setSuggestions([])
    setStatus('Đang tra cứu vị trí…')
    try {
      const result = await shopRequest<Location>(endpoint(kind, values), { signal: controller.signal })
      if (controller.signal.aborted) return
      onChange(result.address || fallbackAddress, result)
      setStatus('')
    } catch (error) {
      if (controller.signal.aborted) return
      if (point) onChange(fallbackAddress, point)
      setStatus(error instanceof Error ? error.message : 'Không thể tra cứu vị trí.')
    }
  }

  return <div className="space-y-2 border-t border-auth-line pt-4">
    <label htmlFor={id} className="text-xs font-bold">{uiText('Vị trí trên bản đồ *')}</label>
    <input id={id} value={address} name="address" required maxLength={350} autoComplete="off"
      className="block w-full rounded-field border border-auth-line px-3 py-2 text-sm"
      onChange={(event) => {
        request.current?.abort()
        setSuggestions([])
        setStatus('')
        setSearching(true)
        onChange(event.target.value)
      }} />
    {searching && suggestions.length > 0 && <ul aria-label={uiText('Địa chỉ gợi ý')} className="max-h-48 divide-y divide-auth-line overflow-auto rounded-field border border-auth-line">
      {suggestions.map(({ refId, display }) => <li key={refId}>
        <button type="button" className="w-full px-3 py-2 text-left text-xs hover:bg-auth-cream" onClick={() => void lookup('place', { refId }, display)}>{display}</button>
      </li>)}
    </ul>}
    <VietmapCanvas className="h-48" center={location} points={points} editable hideBasePlaces
      onPick={(point) => {
        onChange(address, point)
        void lookup('reverse', { lat: String(point.lat), lng: String(point.lng) }, address, point)
      }} />
    {location && <p className="text-xs text-muted">{location.lat.toFixed(6)}, {location.lng.toFixed(6)}</p>}
    {status && <p role="status" className="text-xs text-muted">{status}</p>}
  </div>
}
