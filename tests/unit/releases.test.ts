import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hasItem, statusAfterSave, withItem, type ReleaseItem } from '../../src/lib/releases'

test('an item goes in once, saved as an id', () => {
  const items: ReleaseItem[] = [{ relationTo: 'pages', value: { id: 3 } }]
  assert.deepEqual(withItem(items, { relationTo: 'site-settings', value: 1 }), [
    { relationTo: 'pages', value: 3 },
    { relationTo: 'site-settings', value: 1 },
  ])
  assert.deepEqual(withItem(items, { relationTo: 'pages', value: 3 }), [{ relationTo: 'pages', value: 3 }])
  // The same id in another collection is another document.
  assert.equal(withItem(items, { relationTo: 'articles', value: 3 }).length, 2)
  assert.deepEqual(withItem(null, { relationTo: 'pages', value: 7 }), [{ relationTo: 'pages', value: 7 }])
})

test('a release lists a document by collection and id', () => {
  const items: ReleaseItem[] = [{ relationTo: 'pages', value: 3 }]
  assert.equal(hasItem(items, { relationTo: 'pages', value: { id: 3 } }), true)
  assert.equal(hasItem(items, { relationTo: 'articles', value: 3 }), false)
  assert.equal(hasItem(undefined, { relationTo: 'pages', value: 3 }), false)
})

test('a time makes a release planned; without one it is open; published stays published', () => {
  assert.equal(statusAfterSave('open', '2027-01-01T08:00:00.000Z'), 'scheduled')
  assert.equal(statusAfterSave('scheduled', null), 'open')
  assert.equal(statusAfterSave('failed', null), 'open')
  assert.equal(statusAfterSave('failed', '2027-01-01T08:00:00.000Z'), 'scheduled')
  assert.equal(statusAfterSave('published', null), 'published')
  assert.equal(statusAfterSave(undefined, undefined), 'open')
})
