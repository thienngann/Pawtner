import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appointmentStatus } from '../src/features/booking/appointmentStatus.ts'

test('maps both cancellation sources and preserves unknown status distinctly', () => {
  assert.equal(appointmentStatus('CANCELLED_BY_CUSTOMER'), 'Đã hủy')
  assert.equal(appointmentStatus('CANCELLED_BY_SHOP'), 'Đã hủy')
  assert.equal(appointmentStatus('REJECTED_BY_SHOP'), 'Đã hủy')
  assert.equal(appointmentStatus('NEW_STATUS'), 'Không xác định')
})
