import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Map as Vietmap, Marker } from '@vietmap/vietmap-gl-js'
import '@vietmap/vietmap-gl-js/dist/vietmap-gl.css'
import type { Coordinates } from '../profile/shop/shopRegistration'
import { defaultMapCenter, vietmapTileKey as tileKey } from './vietmapConfig'

type Point = Coordinates & { id: string; name?: string; image?: string; selected?: boolean }

const poiLayerName = /\b(?:poi|points?[\s_-]+of[\s_-]+interest)\b/i

function hideBasemapPlaces(map: Vietmap) {
  for (const layer of map.getStyle().layers) {
    const id = layer.id.replaceAll('_', '-')
    const sourceLayer = layer['source-layer']?.replaceAll('_', '-') ?? ''
    if (poiLayerName.test(id) || poiLayerName.test(sourceLayer)) {
      map.setLayoutProperty(layer.id, 'visibility', 'none')
    } else if (layer.type === 'symbol' && layer.layout?.['icon-image']) {
      map.setLayoutProperty(layer.id, 'icon-image', null)
    }
  }
}

export default function VietmapCanvas({ points, center, zoom = 13, focus, editable, hideBasePlaces, onPick, onPointClick, className }: {
  points: Point[]
  center?: Coordinates
  zoom?: number
  focus?: number
  editable?: boolean
  hideBasePlaces?: boolean
  onPick?: (coordinates: Coordinates) => void
  onPointClick?: (id: string) => void
  className?: string
}) {
  const node = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Vietmap>()
  const [sdk, setSdk] = useState<typeof import('@vietmap/vietmap-gl-js/dist/vietmap-gl.js').default>()
  const [status, setStatus] = useState('Đang tải bản đồ VIETMAP…')
  const pick = useEffectEvent((coordinates: Coordinates) => { if (editable) onPick?.(coordinates) })
  const select = useEffectEvent((id: string) => onPointClick?.(id))
  const initial = useRef(center ?? defaultMapCenter)

  useEffect(() => {
    if (!tileKey || !node.current) return
    const container = node.current
    let instance: Vietmap | undefined
    let active = true
    void import('@vietmap/vietmap-gl-js/dist/vietmap-gl.js').then(({ default: library }) => {
      if (!active) return
      const created = new library.Map({
        container, center: [initial.current.lng, initial.current.lat], zoom,
        style: `https://maps.vietmap.vn/maps/styles/tm/style.json?apikey=${encodeURIComponent(tileKey)}`,
      })
      instance = created
      if (hideBasePlaces) created.once('styledata', () => hideBasemapPlaces(created))
      instance.addControl(new library.NavigationControl(), 'bottom-right')
      instance.on('click', ({ lngLat }) => pick(lngLat.wrap()))
      instance.on('load', () => setStatus(''))
      instance.on('error', ({ error }) => {
        const code = 'status' in error && typeof error.status === 'number' && error.status >= 400
          ? ` (HTTP ${error.status})`
          : ''
        setStatus(`Không thể tải dữ liệu bản đồ VIETMAP${code}.`)
      })
      setSdk(library)
      setMap(instance)
    }, () => {
      if (active) setStatus('Không thể tải thư viện bản đồ VIETMAP. Hãy tải lại trang.')
    }).catch((error: unknown) => {
      if (!active) return
      setStatus(error instanceof Error && error.message.includes('Failed to initialize WebGL')
        ? 'Trình duyệt không khởi tạo được WebGL. Hãy bật tăng tốc đồ họa và mở lại trình duyệt.'
        : 'Không thể khởi tạo bản đồ VIETMAP.')
    })
    return () => { active = false; instance?.remove() }
  }, [hideBasePlaces, zoom])

  const lat = center?.lat
  const lng = center?.lng
  useEffect(() => {
    if (map && lat !== undefined && lng !== undefined) map.easeTo({ center: [lng, lat] })
  }, [map, lat, lng])

  const fitPoints = useEffectEvent(() => {
    if (!map || !sdk || !points.length) return
    const bounds = new sdk.LngLatBounds()
    for (const point of points) bounds.extend([point.lng, point.lat])
    map.fitBounds(bounds, { padding: 45, maxZoom: 15 })
  })
  useEffect(() => {
    if (focus) fitPoints()
  }, [focus])

  useEffect(() => {
    if (!map || !sdk) return
    const markers: Marker[] = points.map((point) => {
      const element = point.name && !editable ? document.createElement('button') : undefined
      if (element) {
        element.type = 'button'
        element.className = point.selected
          ? 'z-10 grid size-12 scale-125 place-items-center rounded-full border-2 border-[#703800] bg-[#fff8eb] ring-4 ring-[#f5a623]/45 shadow-lg transition-transform focus-visible:outline-cocoa'
          : 'grid size-11 place-items-center rounded-full transition-transform hover:scale-105 focus-visible:outline-cocoa'
        element.setAttribute('aria-label', point.name ?? '')
        element.setAttribute('aria-pressed', String(Boolean(point.selected)))
        element.title = point.name ?? ''
        if (point.image) {
          const image = document.createElement('img')
          image.src = point.image
          image.alt = ''
          image.className = point.selected
            ? 'h-[38px] w-[28px] drop-shadow-[0_4px_8px_rgba(112,56,0,0.45)]'
            : 'h-[35px] w-[26px] drop-shadow-md'
          element.append(image)
        } else element.textContent = '📍'
        element.onclick = (event) => { event.stopPropagation(); select(point.id) }
      }
      const marker = new sdk.Marker({ element, draggable: editable })
        .setLngLat([point.lng, point.lat]).addTo(map)
      if (editable) marker.on('dragend', () => pick(marker.getLngLat().wrap()))
      return marker
    })
    return () => { markers.forEach((marker) => marker.remove()) }
  }, [map, sdk, points, editable])

  const message = tileKey ? status : 'Bản đồ VIETMAP chưa được cấu hình.'
  return <section className={`relative min-h-40 overflow-hidden rounded-field bg-search-surface ${className ?? ''}`} aria-label="Bản đồ VIETMAP">
    <div ref={node} style={{ position: 'absolute', inset: 0 }} />
    {message && <p role="status" className="pointer-events-none absolute left-1/2 top-1/2 w-max max-w-[85%] -translate-x-1/2 -translate-y-1/2 rounded bg-white p-2 text-center text-xs text-muted shadow-sm">
      {message}
    </p>}
  </section>
}
