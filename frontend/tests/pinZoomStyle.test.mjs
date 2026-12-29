import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  computePinZoomStyle,
  PIN_FADE_START_ZOOM,
  PIN_HIDE_ZOOM,
  PIN_MAX_SCALE,
  PIN_MIN_SCALE,
  PIN_SCALE_MAX_ZOOM,
  PIN_SCALE_MIN_ZOOM,
} from '../src/features/places/pinZoomStyle.ts'

test('pin scale stays at max for close zoom and shrinks smoothly toward min', () => {
  assert.deepEqual(computePinZoomStyle(PIN_SCALE_MAX_ZOOM + 2), {
    scale: PIN_MAX_SCALE,
    opacity: 1,
    hidden: false,
  })
  assert.deepEqual(computePinZoomStyle(PIN_SCALE_MAX_ZOOM), {
    scale: PIN_MAX_SCALE,
    opacity: 1,
    hidden: false,
  })

  const midZoom = (PIN_SCALE_MAX_ZOOM + PIN_SCALE_MIN_ZOOM) / 2
  const mid = computePinZoomStyle(midZoom)
  assert.ok(mid.scale > PIN_MIN_SCALE && mid.scale < PIN_MAX_SCALE)
  assert.equal(mid.opacity, 1)
  assert.equal(mid.hidden, false)

  const minScaleAtFloor = computePinZoomStyle(PIN_SCALE_MIN_ZOOM)
  assert.equal(minScaleAtFloor.scale, PIN_MIN_SCALE)
})

test('pin opacity fades out past fade threshold and hides completely at hide zoom', () => {
  const atFadeStart = computePinZoomStyle(PIN_FADE_START_ZOOM)
  assert.equal(atFadeStart.opacity, 1)
  assert.equal(atFadeStart.hidden, false)

  const midFade = computePinZoomStyle((PIN_FADE_START_ZOOM + PIN_HIDE_ZOOM) / 2)
  assert.ok(midFade.opacity > 0 && midFade.opacity < 1)
  assert.equal(midFade.hidden, false)

  assert.deepEqual(computePinZoomStyle(PIN_HIDE_ZOOM), {
    scale: PIN_MIN_SCALE,
    opacity: 0,
    hidden: true,
  })
  assert.deepEqual(computePinZoomStyle(4), {
    scale: PIN_MIN_SCALE,
    opacity: 0,
    hidden: true,
  })
})

test('non-finite zoom falls back safely to visible default style', () => {
  const fallback = computePinZoomStyle(Number.NaN)
  assert.equal(fallback.hidden, false)
  assert.equal(fallback.opacity, 1)
  assert.ok(fallback.scale >= PIN_MIN_SCALE && fallback.scale <= PIN_MAX_SCALE)
})
