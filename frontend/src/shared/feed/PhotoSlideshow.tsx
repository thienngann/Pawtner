import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'

type PhotoSlideshowProps = {
  images: string[]
  alt: string
  className?: string
  onTap?: (event: ReactMouseEvent<HTMLElement>) => void
  onLongPress?: () => void
}

export default function PhotoSlideshow({
  images,
  alt,
  className = '',
  onTap,
  onLongPress,
}: PhotoSlideshowProps) {
  const [rawIndex, setRawIndex] = useState(0)
  const index = images.length > 0 ? Math.min(rawIndex, images.length - 1) : 0
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const holdTimer = useRef<number | null>(null)
  const suppressNextClick = useRef(false)
  const total = images.length
  const hasMultiple = total > 1

  function clearHold() {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
  }

  function goPrev() {
    if (!hasMultiple) return
    setRawIndex((current) => (current <= 0 ? total - 1 : current - 1))
  }

  function goNext() {
    if (!hasMultiple) return
    setRawIndex((current) => (current >= total - 1 ? 0 : current + 1))
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return
    suppressNextClick.current = false
    swipeStart.current = { x: event.clientX, y: event.clientY }
    clearHold()
    if (onLongPress) {
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = null
        suppressNextClick.current = true
        onLongPress()
      }, 500)
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = swipeStart.current
    if (!start) return
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
      clearHold()
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    clearHold()
    const start = swipeStart.current
    swipeStart.current = null
    if (!start || !hasMultiple) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      suppressNextClick.current = true
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  const currentSrc = images[index] ?? ''

  return (
    <div
      className={`relative select-none overflow-hidden bg-black ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        clearHold()
        swipeStart.current = null
      }}
      onClick={(event) => {
        if (suppressNextClick.current) {
          suppressNextClick.current = false
          return
        }
        onTap?.(event)
      }}
      onKeyDown={(event) => {
        if (!hasMultiple) return
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          goPrev()
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          goNext()
        }
      }}
      tabIndex={hasMultiple ? 0 : undefined}
      aria-roledescription={hasMultiple ? 'carousel' : undefined}
      aria-label={hasMultiple ? `${alt || 'Trình chiếu ảnh'} (${index + 1}/${total})` : alt}
    >
      {currentSrc && (
        <img
          src={currentSrc}
          alt={hasMultiple ? `${alt || 'Ảnh bài đăng'} (${index + 1}/${total})` : alt}
          draggable={false}
          className="h-full w-full object-contain"
        />
      )}

      {hasMultiple && (
        <>
          <div
            className="pointer-events-auto absolute inset-x-12 top-3 z-20 flex items-center gap-1"
            onClick={(event) => event.stopPropagation()}
          >
            {images.map((_, dotIndex) => (
              <button
                key={dotIndex}
                type="button"
                aria-label={`Xem ảnh ${dotIndex + 1} / ${total}`}
                aria-current={dotIndex === index ? 'true' : undefined}
                onClick={() => setRawIndex(dotIndex)}
                className="group flex flex-1 cursor-pointer items-center py-1 focus-visible:outline-amber"
              >
                <span
                  className={`block h-[3px] w-full rounded-full transition-colors ${
                    dotIndex === index ? 'bg-white' : 'bg-white/40 group-hover:bg-white/70'
                  }`}
                />
              </button>
            ))}
          </div>

          <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
            {index + 1}/{total}
          </span>

          <button
            type="button"
            aria-label="Ảnh trước"
            onClick={(event) => {
              event.stopPropagation()
              goPrev()
            }}
            onPointerDown={(event) => event.stopPropagation()}
            className="absolute left-2.5 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-xs transition hover:bg-black/65 focus-visible:outline-amber"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>

          <button
            type="button"
            aria-label="Ảnh tiếp theo"
            onClick={(event) => {
              event.stopPropagation()
              goNext()
            }}
            onPointerDown={(event) => event.stopPropagation()}
            className="absolute right-2.5 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-xs transition hover:bg-black/65 focus-visible:outline-amber"
          >
            <ChevronRight size={20} strokeWidth={2.5} />
          </button>
        </>
      )}
    </div>
  )
}
