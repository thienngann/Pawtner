import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// Runs the real hook that both DesktopSidebar and HomeNavigation use, with only its imports stubbed.
const stubs = {
  react: `
    let state
    export const useState = (initial) => [state ?? initial, (value) => { state = value }]
    export const useEffect = (effect) => { effect() }`,
  './appointmentEvents': 'export const subscribeAppointmentRefresh = () => () => {}',
  './appointmentApi': 'export const getMyAppointments = async () => globalThis.testAppointments',
  './useOwnerServerAppointments': 'export default () => ({ records: globalThis.testAppointments })',
}
registerHooks({
  resolve: (specifier, context, next) => specifier in stubs
    ? { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true }
    : next(specifier, context),
})
const { useOpenAppointmentCount } = await import('../src/features/booking/appointmentNavigation.ts')

const open = ['PENDING', 'CONFIRMED', 'RECEIVED', 'IN_PROGRESS']
const closed = ['COMPLETED', 'RETURNED', 'EXPIRED', 'NO_SHOW', 'CANCELLED', 'REJECTED_BY_SHOP',
  'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SHOP']

async function count(shopOwner, statuses) {
  globalThis.testAppointments = statuses.map((status) => ({ status }))
  useOpenAppointmentCount(shopOwner)
  await new Promise(setImmediate)
  return useOpenAppointmentCount(shopOwner)
}

for (const [role, shopOwner] of [['customer', false], ['shop owner', true]]) {
  test(`${role} badge counts every open status, including RECEIVED, and no closed one`, async () => {
    for (const status of open) assert.equal(await count(shopOwner, [status]), 1, status)
    for (const status of closed) assert.equal(await count(shopOwner, [status]), 0, status)
    assert.equal(await count(shopOwner, [...open, ...closed]), 4)
  })
}
