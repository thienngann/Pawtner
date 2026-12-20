import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'

const repo = new URL('../../', import.meta.url)
const asset = new URL('backend/src/main/resources/static/assets/feed-videos/', repo)

test('the demo has 30 distinct video identities with corresponding seed entries and posters', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', asset), 'utf8'))
  const seed = readFileSync(new URL('backend/src/main/resources/db/demo/video-feed.sql', repo), 'utf8')
  const hashes = readFileSync(new URL('backend/src/main/resources/db/demo/video-sha256.properties', repo), 'utf8')
  assert.equal(manifest.legacy.length, 8)
  assert.equal(manifest.demo.length, 22)
  const verified = new Set()
  for (const { file, sha256 } of [...manifest.legacy, ...manifest.demo]) {
    const actual = createHash('sha256').update(readFileSync(new URL(file, asset))).digest('hex')
    assert.equal(actual, sha256, file)
    assert.ok(!verified.has(sha256), file)
    assert.ok(hashes.includes(file + '=' + sha256), file)
    verified.add(sha256)
  }
  assert.equal(new Set(manifest.demo.map(({ sourceSha256 }) => sourceSha256)).size, 22)
  for (const { file, poster, source, licenseUrl } of manifest.demo) {
    assert.ok(statSync(new URL(poster, asset)).size > 0, poster)
    assert.ok(seed.includes('/assets/feed-videos/' + file), file)
    assert.ok(seed.includes('/assets/feed-videos/' + poster), poster)
    assert.ok(new URL(source).hostname && new URL(licenseUrl).hostname, file)
  }
})
