import assert from 'node:assert/strict'
import { test } from 'node:test'

import { dashboardLayout } from '../../src/lib/admin-dashboard'
import { hiddenUnless, inNavOrder } from '../../src/lib/admin-nav'
import { checkHref, HEALTH_CHECKS, internalLinks, whereQuery, type LinkTargets } from '../../src/lib/content-health'

const as = (role?: string) => ({ user: role ? { role } : null })
const slugs = (role?: string) => dashboardLayout(role).map((w) => w.widgetSlug)

test('sidebar groups come in task order, others last, order kept within a group', () => {
  const sorted = inNavOrder([
    { slug: 'users', admin: { group: 'Innstillinger' } },
    { slug: 'x' },
    { slug: 'fonts', admin: { group: 'Utforming' } },
    { slug: 'pages', admin: { group: 'Innhold' } },
    { slug: 'forms', admin: { group: 'Skjemaer' } },
    { slug: 'articles', admin: { group: 'Innhold' } },
  ])
  assert.deepEqual(sorted.map((e) => e.slug), ['pages', 'articles', 'fonts', 'forms', 'users', 'x'])
})

test('each role sees only what it can use in the sidebar', () => {
  assert.equal(hiddenUnless.editor(as('editor')), false)
  assert.equal(hiddenUnless.editor(as('reviewer')), true)
  assert.equal(hiddenUnless.publisher(as('editor')), true)
  assert.equal(hiddenUnless.publisher(as('publisher')), false)
  assert.equal(hiddenUnless.admin(as('publisher')), true)
  assert.equal(hiddenUnless.admin(as('admin')), false)
  assert.equal(hiddenUnless.editor(as()), true)
})

test('the dashboard starts with the work each role has', () => {
  assert.deepEqual(slugs('editor'), ['work-actions', 'work-review', 'work-drafts', 'content-health', 'work-submissions', 'collections'])
  assert.deepEqual(slugs('reviewer'), ['work-review', 'collections'])
  // Before the site is served on its own domain, the move checklist is part of the work.
  assert.deepEqual(slugs('admin').slice(-3), ['recent-changes', 'move-checklist', 'collections'])
  assert.ok(slugs('publisher').includes('move-checklist'))
  assert.ok(!slugs('editor').includes('move-checklist'))
  assert.deepEqual(slugs(undefined), ['collections'])
})

test('a content check links to the list of what it found', () => {
  assert.equal(whereQuery({ or: [{ alt: { exists: false } }] }), 'where%5Bor%5D%5B0%5D%5Balt%5D%5Bexists%5D=false')
  const alt = HEALTH_CHECKS.find((c) => c.id === 'alt')!
  const href = checkHref('/admin', alt)
  assert.ok(href.startsWith('/admin/collections/media?'))
  assert.ok(decodeURIComponent(href).includes('where[and][0][mimeType][contains]=image'))
  assert.equal(new Set(HEALTH_CHECKS.map((c) => c.id)).size, HEALTH_CHECKS.length)
})

test('a description check tests each document and links to the ids it found', () => {
  const check = HEALTH_CHECKS.find((c) => c.id === 'page-description')!
  assert.equal(check.missing!({ meta: { description: '  ' } }), true)
  assert.equal(check.missing!({}), true)
  assert.equal(check.missing!({ meta: { description: 'Om oss' } }), false)
  assert.equal(decodeURIComponent(checkHref('/admin', check, [3, 7])), '/admin/collections/pages?where[id][in][0]=3&where[id][in][1]=7')
})

test('a link check finds links to pages, articles and documents that are gone or not published', () => {
  const targets: LinkTargets = { pages: new Set([1, 2]), articles: new Set([5]), documents: new Set([8]) }
  const button = (relationTo: string, value: unknown) => ({ link: { type: 'reference', reference: { relationTo, value }, label: 'Les mer' } })
  const inText = (relationTo: string, value: unknown) => ({
    richText: { root: { children: [{ type: 'paragraph', children: [{ type: 'link', fields: { linkType: 'internal', doc: { relationTo, value } } }] }] } },
  })
  // Both kinds of link, an id or a populated document.
  assert.deepEqual(internalLinks({ layout: [button('pages', 1), inText('documents', { id: 8, title: 'Rapport' })] }), [
    { relationTo: 'pages', id: 1 },
    { relationTo: 'documents', id: 8 },
  ])
  // Custom addresses and empty references are not checked.
  assert.deepEqual(internalLinks({ link: { type: 'custom', url: '/om-oss' }, other: { type: 'reference', reference: null } }), [])

  const pages = HEALTH_CHECKS.find((c) => c.id === 'page-links')!
  assert.equal(pages.missing!({ layout: [button('pages', 2), inText('articles', 5)] }, targets), false)
  assert.equal(pages.missing!({ layout: [button('pages', 3)] }, targets), true)
  assert.equal(pages.missing!({ layout: [inText('documents', 9)] }, targets), true)
  // The menu and footer are checked too.
  const settings = HEALTH_CHECKS.find((c) => c.id === 'settings-links')!
  assert.equal(settings.missing!({ nav: [{ link: { type: 'reference', reference: { relationTo: 'articles', value: 6 } } }] }, targets), true)
})
