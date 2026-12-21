import { uiText } from '../../../features/settings/accountLanguage'
import { Heart, Star } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { setPlaceSaved, type SavedPlace } from '../../../features/places/savedPlaces'
import { shopDetailsPath } from '../../../features/shops/shopApi'

export function PlaceSaveButton({ id, name, saved }: { id: string; name: string; saved: boolean | undefined }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)

  async function toggle() {
    if (pending || saved === undefined) return
    setPending(true)
    setError(false)
    try {
      await setPlaceSaved(id, !saved)
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return <div className="shrink-0">
    <button type="button" disabled={pending || saved === undefined} aria-pressed={Boolean(saved)}
      aria-label={`${saved ? 'Bỏ lưu' : 'Lưu'} ${name}`} onClick={() => void toggle()}
      className="grid size-9 place-items-center rounded-pill text-cocoa focus-visible:outline-amber disabled:opacity-50">
      <Heart size={19} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
    {error && <p role="alert" className="max-w-36 text-xs text-cocoa">{uiText('Không thể cập nhật địa điểm đã lưu.')}</p>}
  </div>
}

export default function SavedPlaceList({ items, loading, error, readOnly = false, onSelect, actions }: {
  items?: SavedPlace[]
  loading: boolean
  error?: string
  readOnly?: boolean
  onSelect?: (id: string) => boolean
  actions?: (place: SavedPlace) => ReactNode
}) {
  return <div className="space-y-3 py-3">
    {error && <p role="alert" className="px-3 text-sm text-cocoa">{uiText(error)}</p>}
    {loading && !items && <p role="status" className="px-3 text-sm text-muted">{uiText('Đang tải địa điểm đã lưu.')}</p>}
    {!loading && !error && !items?.length && <p role="status" className="px-3 text-sm text-muted">{uiText('Chưa có địa điểm đã lưu.')}</p>}
    {items && items.length > 0 && <ul className={actions ? 'grid gap-3 lg:grid-cols-2' : 'space-y-3'}>
      {items.map(place => {
        const name = place.name ?? 'Địa điểm hiện không còn khả dụng'
        return <li key={place.shopId} className="flex items-center gap-3 rounded-field border border-auth-line bg-white p-3">
          {place.imageUrl && <img src={place.imageUrl} alt="" className="size-14 shrink-0 rounded-field object-cover" />}
          <div className="min-w-0 flex-1 space-y-1 text-sm">
            {place.available ? <Link className="font-bold hover:underline" to={shopDetailsPath(place.shopId)}
              onClick={event => {
                if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && onSelect?.(place.shopId)) event.preventDefault()
              }}>{name}</Link>
              : <span className="font-bold">{name}</span>}
            {place.description && <p className="text-muted">{place.description}</p>}
            {place.averageRating != null && <p className="flex items-center gap-1 text-muted">
              <Star size={13} className="fill-cocoa text-cocoa" aria-hidden="true" />
              {place.averageRating.toFixed(1)} ({place.reviewCount})
            </p>}
            {actions && place.available && <>
              {place.address && <p>{place.address}</p>}
              {place.openingHours && <p>{place.openingHours}</p>}
              {place.phone && <a href={`tel:${place.phone}`}>{place.phone}</a>}
              {actions(place)}
            </>}
          </div>
          {!readOnly && <PlaceSaveButton id={place.shopId} name={name} saved={!loading ? true : undefined} />}
        </li>
      })}
    </ul>}
  </div>
}
