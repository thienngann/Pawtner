import type { CSSProperties } from 'react'
import { Heart } from 'lucide-react'

export type HeartBurst = {
  id: number
  x: number
  y: number
  tilt: number
}

export function DoubleTapHeartOverlay({ hearts }: { hearts: HeartBurst[] }) {
  if (hearts.length === 0) return null
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {hearts.map((heart) => (
        <span
          key={heart.id}
          className="pawtner-heart-pop absolute"
          style={
            {
              left: `${heart.x}px`,
              top: `${heart.y}px`,
              '--heart-tilt': `${heart.tilt}deg`,
            } as CSSProperties
          }
        >
          <Heart
            size={84}
            fill="currentColor"
            strokeWidth={0}
            className="text-amber drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
          />
        </span>
      ))}
    </div>
  )
}
