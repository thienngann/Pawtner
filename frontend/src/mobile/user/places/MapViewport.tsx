import { uiText } from '../../../features/settings/accountLanguage'
import { LocateFixed } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import Button from '../../../shared/ui/Button'

const center = { x: 0, y: 0 }
const initialView = { ...center, scale: 1.25 }
const keyboardOffsets: Record<string, typeof center> = {
  ArrowLeft: { x: 0.05, y: 0 },
  ArrowRight: { x: -0.05, y: 0 },
  ArrowUp: { x: 0, y: 0.05 },
  ArrowDown: { x: 0, y: -0.05 },
}

function constrain(value: number, scale: number) {
  const margin = (scale - 1) / 2
  return Math.max(-margin, Math.min(margin, value))
}

export default function MapViewport({ children, image, focusRequest }: { children: ReactNode; image: string; focusRequest: number }) {
  const [view, setView] = useState(initialView)
  const planeRef = useRef<HTMLDivElement>(null)
  const handledFocus = useRef(focusRequest)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<{ id: number; x: number; y: number; origin: typeof center; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const margin = (view.scale - 1) / 2

  useEffect(() => {
    if (focusRequest === handledFocus.current) return
    const frame = requestAnimationFrame(() => {
      handledFocus.current = focusRequest
      const plane = planeRef.current
      const pins = plane?.querySelectorAll('button[aria-pressed]')
      if (!plane || !pins?.length) return
      const bounds = plane.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      const positions = Array.from(pins, (pin) => {
        const rect = pin.getBoundingClientRect()
        return {
          x: (rect.left + rect.width / 2 - bounds.left) / bounds.width,
          y: (rect.top + rect.height / 2 - bounds.top) / bounds.height,
        }
      })
      const xs = positions.map(({ x }) => x)
      const ys = positions.map(({ y }) => y)
      const left = Math.min(...xs)
      const right = Math.max(...xs)
      const top = Math.min(...ys)
      const bottom = Math.max(...ys)
      const span = Math.max(right - left, bottom - top)
      const scale = Math.max(1.08, Math.min(1.7, 0.72 / span))
      setView({
        x: constrain((0.5 - (left + right) / 2) * scale, scale),
        y: constrain((0.5 - (top + bottom) / 2) * scale, scale),
        scale,
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [focusRequest])

  function move(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.x
    const dy = event.clientY - active.y
    if (!active.moved) {
      if (Math.hypot(dx, dy) < 5) return
      event.currentTarget.setPointerCapture(event.pointerId)
      active.moved = true
      suppressClick.current = true
      setDragging(true)
    }
    const { clientWidth, clientHeight } = event.currentTarget
    setView(({ scale }) => ({
      x: constrain(active.origin.x + dx / clientWidth, scale),
      y: constrain(active.origin.y + dy / clientHeight, scale),
      scale,
    }))
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id !== event.pointerId) return
    gesture.current = null
    setDragging(false)
  }

  return (
    <section className="relative col-start-1 row-start-1 min-h-0 overflow-hidden rounded-field bg-search-surface lg:rounded-none"
      aria-label={uiText('Bản đồ khu vực Thủ Thiêm')}>
      <div
        tabIndex={0}
        aria-label={uiText('Di chuyển bản đồ bằng phím mũi tên')}
        className={`absolute inset-0 touch-none select-none overflow-clip focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-cocoa ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onKeyDown={(event) => {
          const step = keyboardOffsets[event.key]
          if (!step || event.target !== event.currentTarget) return
          event.preventDefault()
          setView(({ x, y, scale }) => ({ x: constrain(x + step.x, scale), y: constrain(y + step.y, scale), scale }))
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return
          suppressClick.current = false
          gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: view, moved: false }
        }}
        onClickCapture={(event) => {
          if (suppressClick.current && event.detail > 0) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={(event) => { if (event.target === event.currentTarget) finish(event) }}
        onPointerLeave={(event) => { if (!gesture.current?.moved) finish(event) }}
        onDragStart={(event) => event.preventDefault()}
        onFocus={(event) => {
          if (event.target === event.currentTarget || !event.target.matches(':focus-visible')) return
          const viewport = event.currentTarget.getBoundingClientRect()
          const pin = event.target.getBoundingClientRect()
          const dx = Math.max(0, viewport.left - pin.left) - Math.max(0, pin.right - viewport.right)
          const dy = Math.max(0, viewport.top - pin.top) - Math.max(0, pin.bottom - viewport.bottom)
          if (dx || dy) setView(({ x, y, scale }) => ({
            x: constrain(x + dx / viewport.width, scale),
            y: constrain(y + dy / viewport.height, scale),
            scale,
          }))
        }}
      >
        <div
          ref={planeRef}
          className="absolute grid grid-cols-[63fr_21fr_16fr] grid-rows-[20fr_10fr_20fr_22fr_10fr_18fr]"
          style={{ width: `${view.scale * 100}%`, height: `${view.scale * 100}%`, left: `${(view.x - margin) * 100}%`, top: `${(view.y - margin) * 100}%` }}
        >
          <img src={image} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full object-fill opacity-85 lg:opacity-100" />
          {children}
        </div>
      </div>
      <Button size="icon" variant="outline" aria-label={uiText('Về giữa bản đồ')} title={uiText('Về giữa bản đồ')}
        className="absolute bottom-7 right-3 shadow-sm" onClick={() => setView(initialView)}>
        <LocateFixed size={17} aria-hidden="true" />
      </Button>
      <a href="https://www.openstreetmap.org/copyright" className="absolute bottom-0 right-0 bg-white/85 px-1 text-[9px] text-ink underline">
        © OpenStreetMap
      </a>
    </section>
  )
}
