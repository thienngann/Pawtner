import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validSettingsImage, validAccountPassword, requestBrowserNotificationPermission } from '../src/features/settings/settingsValidation.ts'

test('avatar and help screenshots accept PNG or JPEG only within their respective size limit', () => {
  assert.equal(validSettingsImage({ type: 'image/png', size: 2 * 1024 * 1024 }, 2 * 1024 * 1024), true)
  assert.equal(validSettingsImage({ type: 'image/jpeg', size: 10_000_000 }, 10_000_000), true)
  assert.equal(validSettingsImage({ type: 'image/jpeg', size: 10_000_001 }, 10_000_000), false)
  assert.equal(validSettingsImage({ type: 'image/gif', size: 100 }, 10_000_000), false)
  assert.equal(validSettingsImage({ type: 'image/png', size: 0 }, 10_000_000), false)
})

test('account password must contain uppercase, lowercase and numeric characters and avoid the account name', () => {
  assert.equal(validAccountPassword('PawtnerStrong42!', 'Test User'), true)
  assert.equal(validAccountPassword('pawtnerstrong42', 'Test User'), false)
  assert.equal(validAccountPassword('PAWTNER42!', 'Test User'), false)
  assert.equal(validAccountPassword('TestUser42!', 'Test User'), false)
  assert.equal(validAccountPassword('Password123', 'Test User'), false)
})

test('browser notification request preserves denied or dismissed permission; granted permission avoids prompting', async () => {
  assert.equal(await requestBrowserNotificationPermission(undefined), 'unsupported')
  assert.equal(await requestBrowserNotificationPermission({ permission: 'default', requestPermission: async () => 'denied' }), 'denied')
  assert.equal(await requestBrowserNotificationPermission({ permission: 'default', requestPermission: async () => 'default' }), 'default')
  assert.equal(await requestBrowserNotificationPermission({ permission: 'granted', requestPermission: async () => { throw Error('Unexpected prompt') } }), 'granted')
})
