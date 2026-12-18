import assert from 'node:assert/strict'
import { test } from 'node:test'
import { playbackDelta, watchThreshold } from '../src/features/feed/playbackTiming.ts'

test('watch threshold uses 80 percent for short clips and caps at one second', () => {
  assert.equal(watchThreshold(1000), 800)
  assert.equal(watchThreshold(1001), 801)
  assert.equal(watchThreshold(20_000), 1000)
  assert.equal(watchThreshold(), 1000)
})

test('playback deltas exclude seek, loop wrap, stall, and long gaps', () => {
  const mark = (mediaMs, wallMs) => ({ mediaMs, wallMs })
  assert.equal(playbackDelta(mark(0, 0), mark(250, 250), 1), 250)
  assert.equal(playbackDelta(mark(0, 0), mark(500, 250), 2), 250)
  assert.equal(playbackDelta(mark(0, 0), mark(125, 250), 0.5), 125)
  assert.equal(playbackDelta(mark(0, 0), mark(5000, 250), 1), 0)
  assert.equal(playbackDelta(mark(980, 0), mark(20, 40), 1), 0)
  assert.equal(playbackDelta(mark(0, 0), mark(0, 250), 1), 0)
  assert.equal(playbackDelta(mark(0, 0), mark(250, 4000), 1), 0)
})
