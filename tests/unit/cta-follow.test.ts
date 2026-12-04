import assert from 'node:assert/strict'
import { test } from 'node:test'

import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { CallToActionComponent, CardsComponent } from '../../src/blocks/components'
import { pageBlocks } from '../../src/blocks/configs'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

// A call to action can end in round links to the site's social media and a button that opens a form
// (a newsletter sign-up); cards can carry tags. Both are optional and add nothing when empty.

const props = { site: DEFAULT_SITE, locale: DEFAULT_LOCALE }
const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el)

const form = {
  id: 7,
  title: 'Newsletter',
  fields: [{ blockType: 'email', name: 'email', label: 'Email', required: true }],
  submitButtonLabel: 'Subscribe',
  confirmationType: 'message',
}

test('cta: social links are round, named icon links that open safely', () => {
  const social = [
    { network: 'linkedin', url: 'https://linkedin.com/company/x' },
    { network: 'x', url: 'https://twitter.com/x' },
  ]
  const h = html(createElement(CallToActionComponent, { ...props, block: { blockType: 'cta', heading: 'Follow us', social } as never }))
  assert.match(h, /<a[^>]*href="https:\/\/linkedin.com\/company\/x"[^>]*aria-label="LinkedIn"/)
  assert.match(h, /aria-label="X"/)
  assert.match(h, /rel="noopener noreferrer"/)
  assert.match(h, /size-\[max\(2\.75rem,var\(--share-size-mobile,2\.75rem\)\)\] [^"]*rounded-full/) // at least 44 px, the share buttons' size
  assert.equal((h.match(/<svg/g) ?? []).length, 2)
})

test('cta: a link that is not https is left out', () => {
  const social = [{ network: 'facebook', url: 'javascript:alert(1)' }]
  const h = html(createElement(CallToActionComponent, { ...props, block: { blockType: 'cta', heading: 'Follow us', social } as never }))
  assert.doesNotMatch(h, /javascript:/)
  assert.doesNotMatch(h, /<svg/)
})

test('cta: a form sits behind a button with its own label', () => {
  const block = { blockType: 'cta', heading: 'Follow us', form, formLabel: 'Newsletter Subscribe' }
  // The form uses Next's router; a stand-in is enough to draw it.
  const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} }
  const h = html(createElement(AppRouterContext.Provider, { value: router as never }, createElement(CallToActionComponent, { ...props, block: block as never })))
  assert.match(h, /<details[^>]*>\s*<summary[^>]*class="[^"]*btn[^"]*"[^>]*>Newsletter Subscribe<\/summary>/)
  assert.match(h, /<form/)
  assert.match(h, /name="email"/)
})

test('cta: nothing extra without social links or a form', () => {
  const h = html(createElement(CallToActionComponent, { ...props, block: { blockType: 'cta', heading: 'Follow us' } as never }))
  assert.doesNotMatch(h, /<details|<svg|<ul/)
})

test('cards: tags show as plain pills under the text', () => {
  const items = [{ title: 'Uma’s story', tags: 'Sitara, India,  women ,' }]
  const h = html(createElement(CardsComponent, { ...props, block: { blockType: 'cards', items } as never }))
  const pills = [...h.matchAll(/<li class="[^"]*rounded-full[^"]*">([^<]*)<\/li>/g)].map((m) => m[1])
  assert.deepEqual(pills, ['Sitara', 'India', 'women'])
})

test('the cta and cards configs have the new fields', () => {
  const cta = pageBlocks.find((b) => b.slug === 'cta')!
  const names = cta.fields.map((f) => ('name' in f ? f.name : ''))
  for (const n of ['social', 'form', 'formLabel']) assert.ok(names.includes(n), n)
  const cards = pageBlocks.find((b) => b.slug === 'cards')!
  const items = cards.fields.find((f) => 'name' in f && f.name === 'items') as { fields: { name?: string }[] }
  assert.ok(items.fields.some((f) => f.name === 'tags'))
})
