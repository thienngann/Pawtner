export type PlaybackMark = { mediaMs: number; wallMs: number }

export function playbackDelta(previous: PlaybackMark, next: PlaybackMark, rate: number) {
  const wallMs = next.wallMs - previous.wallMs
  const mediaMs = next.mediaMs - previous.mediaMs
  if (!Number.isFinite(rate) || rate <= 0 || wallMs <= 0 || wallMs > 1000 || mediaMs <= 0
      || mediaMs > wallMs * rate + 80) return 0
  return Math.min(wallMs, mediaMs, mediaMs / rate)
}

export function watchThreshold(durationMs?: number) {
  return durationMs === undefined ? 1000 : Math.min(1000, Math.ceil(durationMs * 4 / 5))
}
