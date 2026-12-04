import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Payload } from 'payload'

import { SingleSettings } from '../../src/components/admin/SingleSettings'

// A fake Payload: `drafts` settings documents found by a draft search, `published` by a plain one.
const payloadWith = (drafts: number, published: number) =>
  ({
    config: { routes: { admin: '/admin' } },
    find: async ({ draft }: { draft: boolean }) => {
      const totalDocs = draft ? drafts : published
      return { docs: totalDocs ? [{ id: 7 }] : [], totalDocs }
    },
  }) as unknown as Payload

// The address SingleSettings sends the editor to, or null when the list stays (redirect() throws, its digest holds the address).
async function target(payload: Payload): Promise<string | null> {
  try {
    await SingleSettings({ payload, user: { id: 1 } as never })
    return null
  } catch (e) {
    return String((e as { digest?: string }).digest).split(';')[2]
  }
}

test('site settings: one settings document opens straight away, also one saved before drafts were turned on', async () => {
  assert.equal(await target(payloadWith(1, 1)), '/admin/collections/site-settings/7')
  // Settings older than drafts have no version yet: the draft search finds nothing, the plain one does.
  assert.equal(await target(payloadWith(0, 1)), '/admin/collections/site-settings/7')
  // Two sites: the list stays.
  assert.equal(await target(payloadWith(2, 2)), null)
  assert.equal(await target(payloadWith(0, 0)), null)
})
