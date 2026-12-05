import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { CONTENT_HEALTH_TAG, flushAllCaches } from '../../src/lib/revalidate'
import { SITE_KEYS } from '../../src/lib/sites'

// With the 'max' profile the next visitor is served the page that was cached before (a 404 for a
// page that did not exist before an import) while the new one is built. An import must make the
// first request already read the new content, so every tag expires at once.
test('flushing the caches expires every content tag and site tag at once, and the layout path', () => {
  const tags: [string, unknown][] = []
  const paths: [string, string][] = []
  flushAllCaches(
    (tag, profile) => tags.push([tag, profile]),
    (path, type) => paths.push([path, type]),
  )
  assert.ok(tags.length > 0)
  assert.ok(tags.every(([, profile]) => (profile as { expire: number }).expire === 0), 'a tag was marked stale instead of expired')
  const names = tags.map(([t]) => t)
  for (const c of ['pages', 'globalSections', 'articles', 'people', 'documents', 'media', 'site-settings', 'redirects', 'appearance']) {
    assert.ok(names.includes(c), c)
    for (const s of SITE_KEYS) assert.ok(names.includes(`${c}:${s}`), `${c}:${s}`)
  }
  for (const s of SITE_KEYS) assert.ok(names.includes(`site:${s}`), `site:${s}`)
  // The dashboard's link checks: an import can break or mend links too.
  assert.ok(names.includes(CONTENT_HEALTH_TAG), CONTENT_HEALTH_TAG)
  assert.deepEqual(paths, [['/', 'layout']])
})

// revalidateTag only queues tags on the request, and a route handler sends them to the cache when it
// returns. The seed's background jobs (the plan import, the media upload) flush minutes after the
// response, so the tags were dropped and a re-import left visitors on the old pages. Next sends tags
// queued while an after() callback runs, so each background job must be awaited inside after().
test('the seed route hands both background jobs to after(), so their cache flush reaches the cache', () => {
  const route = readFileSync('src/app/(frontend)/next/seed/[step]/route.ts', 'utf8')
  assert.match(route, /import \{ after \} from 'next\/server'/)
  assert.doesNotMatch(route, /void \(async/, 'a background job that is not awaited in after()')
  const plan = route.slice(route.indexOf('async function seedPlan'), route.indexOf('async function waitForPlan'))
  assert.match(plan, /after: async \(\) => \{\s*flushCache\(\)/)
  assert.match(plan, /const run = runPlanSeed\([\s\S]*after\(\(\) => run\)/)
  const media = route.slice(route.indexOf('async function seedMedia'), route.indexOf('async function seedPlan'))
  assert.match(media, /const run = \(async \(\) => \{[\s\S]*flushCache\(\)[\s\S]*\}\)\(\)\s*\/\/ See flushCache\.\s*after\(\(\) => run\)/)
})
