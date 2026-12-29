export const DEFAULT_MAP_ZOOM = 13
export const FIT_BOUNDS_MAX_ZOOM = 15

/** Zoom range where pin scale interpolates smoothly between max and min. */
export const PIN_SCALE_MAX_ZOOM = 14
export const PIN_SCALE_MIN_ZOOM = 10
export const PIN_MAX_SCALE = 1
export const PIN_MIN_SCALE = 0.45

/** Zoom range where pins fade out smoothly and become hidden/non-interactive. */
export const PIN_FADE_START_ZOOM = 11
export const PIN_HIDE_ZOOM = 9.5
export const PIN_HIDDEN_OPACITY_EPSILON = 0.01

export type PinZoomStyle = {
  scale: number
  opacity: number
  hidden: boolean
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function round3(value: number) {
  return Math.round(value * 1000) / 1000
}

function linearRatio(value: number, min: number, max: number) {
  if (max <= min) return value >= max ? 1 : 0
  return clamp((value - min) / (max - min), 0, 1)
}

export function computePinZoomStyle(zoom: number): PinZoomStyle {
  const safeZoom = Number.isFinite(zoom) ? zoom : DEFAULT_MAP_ZOOM

  const scaleProgress = linearRatio(safeZoom, PIN_SCALE_MIN_ZOOM, PIN_SCALE_MAX_ZOOM)
  const scale = round3(PIN_MIN_SCALE + (PIN_MAX_SCALE - PIN_MIN_SCALE) * scaleProgress)

  const opacityProgress = linearRatio(safeZoom, PIN_HIDE_ZOOM, PIN_FADE_START_ZOOM)
  const rawOpacity = round3(opacityProgress)
  const hidden = rawOpacity <= PIN_HIDDEN_OPACITY_EPSILON

  return {
    scale,
    opacity: hidden ? 0 : rawOpacity,
    hidden,
  }
}
