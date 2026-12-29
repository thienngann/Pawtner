import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Map as Vietmap, Marker } from '@vietmap/vietmap-gl-js'
import '@vietmap/vietmap-gl-js/dist/vietmap-gl.css'
import type { Coordinates } from '../profile/shop/shopRegistration'
import { computePinZoomStyle, DEFAULT_MAP_ZOOM, FIT_BOUNDS_MAX_ZOOM, type PinZoomStyle } from './pinZoomStyle'
import { defaultMapCenter, vietmapTileKey as tileKey } from './vietmapConfig'
import './vietmapPins.css'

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

function applyPinZoomStyle(container: HTMLElement, zoom: number, previous: PinZoomStyle | null): PinZoomStyle {
  const next = computePinZoomStyle(zoom)
  if (!previous || previous.scale !== next.scale) {
    container.style.setProperty('--pin-scale', String(next.scale))
  }
  if (!previous || previous.opacity !== next.opacity) {
    container.style.setProperty('--pin-opacity', String(next.opacity))
  }
  if (!previous || previous.hidden !== next.hidden) {
    container.style.setProperty('--pin-visibility', next.hidden ? 'hidden' : 'visible')
    container.style.setProperty('--pin-pointer-events', next.hidden ? 'none' : 'auto')
  }
  return next
}

export default function VietmapCanvas({ points, center, zoom = DEFAULT_MAP_ZOOM, focus, editable, hideBasePlaces, onPick, onPointClick, className }: {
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
    let lastPinStyle = applyPinZoomStyle(container, zoom, null)
    const syncPinZoom = () => {
      if (!instance) return
      lastPinStyle = applyPinZoomStyle(container, instance.getZoom(), lastPinStyle)
    }
    void import('@vietmap/vietmap-gl-js/dist/vietmap-gl.js').then(({ default: library }) => {
      if (!active) return
      const created = new library.Map({
        container, center: [initial.current.lng, initial.current.lat], zoom,
        style: `https://maps.vietmap.vn/maps/styles/tm/style.json?apikey=${encodeURIComponent(tileKey)}`,
      })
      instance = created
      syncPinZoom()
      if (hideBasePlaces) created.once('styledata', () => hideBasemapPlaces(created))
      instance.addControl(new library.NavigationControl(), 'bottom-right')
      instance.on('zoom', syncPinZoom)
      instance.on('click', ({ lngLat }) => pick(lngLat.wrap()))
      instance.on('load', () => {
        syncPinZoom()
        setStatus('')
      })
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
    return () => {
      active = false
      instance?.off('zoom', syncPinZoom)
      instance?.remove()
    }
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
    map.fitBounds(bounds, { padding: 45, maxZoom: FIT_BOUNDS_MAX_ZOOM })
  })
  useEffect(() => {
    if (focus) fitPoints()
  }, [focus])

  useEffect(() => {
    if (!map || !sdk) return
    const markers: Marker[] = points.map((point) => {
      let element: HTMLElement | undefined
      if (point.name && !editable) {
        const selected = Boolean(point.selected)
        const anchor = document.createElement('div')
        anchor.className = 'vietmap-pin-anchor'
        anchor.dataset.selected = String(selected)

        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'vietmap-pin-button'
        button.dataset.selected = String(selected)
        button.setAttribute('aria-label', point.name)
        button.setAttribute('aria-pressed', String(selected))
        button.title = point.name
        if (point.image) {
          const image = document.createElement('img')
          image.src = point.image
          image.alt = ''
          image.draggable = false
          image.className = selected ? 'vietmap-pin-icon vietmap-pin-icon--selected' : 'vietmap-pin-icon'
          button.append(image)
        } else {
          const fallback = document.createElement('span')
          fallback.setAttribute('aria-hidden', 'true')
          fallback.className = 'vietmap-pin-fallback'
          fallback.textContent = '📍'
          button.append(fallback)
        }
        button.onclick = (event) => { event.stopPropagation(); select(point.id) }
        anchor.append(button)
        element = anchor
      }
      const marker = new sdk.Marker({ element, draggable: editable, anchor: 'bottom' })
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
