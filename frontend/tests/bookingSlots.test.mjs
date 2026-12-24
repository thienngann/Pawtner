import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shopSlots, overlapsBusySlot } from '../src/features/booking/bookingSlots.ts'

test('slots use 30 minute boundaries and support overnight opening hours', () => {
  assert.deepEqual(shopSlots('08:15', '10:00', 30), ['08:30', '09:00', '09:30'])
  assert.deepEqual(shopSlots('22:00', '02:00', 0, true), ['00:00', '00:30', '01:00', '01:30'])
})

test('busy intervals use exclusive ends and the full service duration', () => {
  const busy = [{ start: '2030-01-01T10:00:00+07:00', end: '2030-01-01T11:00:00+07:00' }]
  assert.equal(overlapsBusySlot('2030-01-01T09:30:00+07:00', 30, busy), false)
  assert.equal(overlapsBusySlot('2030-01-01T09:30:00+07:00', 60, busy), true)
  assert.equal(overlapsBusySlot('2030-01-01T11:00:00+07:00', 30, busy), false)
})
