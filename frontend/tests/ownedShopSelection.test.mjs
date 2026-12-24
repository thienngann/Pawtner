import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectOwnedShopId } from '../src/features/profile/shop/ownedShopSelection.ts'

test('keeps an owned selection and falls back deterministically when it disappears', () => {
  const profiles = [{ shop: { id: 'b', name: 'B' } }, { shop: { id: 'a', name: 'A' } }]
  assert.equal(selectOwnedShopId(profiles, 'b'), 'b')
  assert.equal(selectOwnedShopId(profiles, 'missing'), 'a')
  assert.equal(selectOwnedShopId([], 'b'), undefined)
})
