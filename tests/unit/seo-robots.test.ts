import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Page } from '../../src/payload-types'
import { robotsBlocksAll } from '../../src/lib/launch-check'
import { buildMetadata, robotsTxt } from '../../src/lib/seo'
import { DEFAULT_LOCALE, DEFAULT_SITE, indexable, SITES } from '../../src/lib/sites'

// Next merges a page's metadata over the layout's key by key, and a key that is present but
// undefined still counts: `robots: undefined` wiped the layout's staging noindex on every page.
const page = (meta: Page['meta'] = {}) => ({ id: 1, title: 'Om oss', site: 'main', layout: [], meta, updatedAt: '', createdAt: '' }) as unknown as Page
const metadata = (doc: Page) => buildMetadata({ site: DEFAULT_SITE, locale: DEFAULT_LOCALE, doc, path: `/${DEFAULT_LOCALE}/om-oss`, alternates: {} })

test('a page not marked noindex leaves robots to the layout, which says noindex on staging', () => {
  assert.equal('robots' in metadata(page()), false)
})

test('a page marked noindex says so itself', () => {
  assert.deepEqual(metadata(page({ noindex: true })).robots, { index: false, follow: true })
})

// Test sites (*.hosait.com) must never reach search results, and after a move the old hosait.com
// address must not compete with the own domain. Only the own domain in production is indexable.
const ownHost = SITES[DEFAULT_SITE].hosts[0]
const withEnv = (env: Record<string, string | undefined>, fn: () => void) => {
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]))
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k]; else process.env[k] = v
  try { fn() } finally { for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v }
}

test('a test site is never indexable, whatever host it answers on', () => {
  withEnv({ SITE_ORIGINS: undefined, HOSAIT_URL: 'https://demo.hosait.com' }, () => {
    assert.equal(indexable('demo.hosait.com'), false)
    assert.equal(indexable(ownHost), false)
  })
})

test('in production only the own hosts are indexable, not the old hosait.com address', () => {
  withEnv({ SITE_ORIGINS: 'production' }, () => {
    assert.equal(indexable(ownHost), true)
    assert.equal(indexable(`${ownHost.toUpperCase()}:443`), true)
    assert.equal(indexable('demo.hosait.com'), false)
    assert.equal(indexable(null), false)
  })
})

test('robots.txt on a test site lets Google and Bing read the noindex and shuts every other crawler out', () => {
  const body = robotsTxt(false, 'https://demo.hosait.com')
  assert.equal(robotsBlocksAll(body), true)
  assert.match(body, /User-agent: Googlebot\nUser-agent: Bingbot\nDisallow:\n/)
  assert.doesNotMatch(body, /Sitemap:/)
})

test('robots.txt on the own domain opens the site and names the sitemap', () => {
  const body = robotsTxt(true, 'https://www.example.com')
  assert.equal(robotsBlocksAll(body), false)
  assert.match(body, /Sitemap: https:\/\/www\.example\.com\/sitemap\.xml/)
})
