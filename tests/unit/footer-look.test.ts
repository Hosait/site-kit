import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Footer } from '../../src/components/Footer'
import { mergeAppearance } from '../../src/lib/appearance'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'
import { validateTheme } from '../../src/lib/theme'
import type { ThemeTokens } from '../../src/lib/theme-tokens'

// The footer's look is a theme setting any site can pick: the logo beside or above the columns, the
// bottom as a ruled bar or one line, and the contact details shown or not. A column can carry a short
// text (e.g. a newsletter sign-up) with or without a heading. With no settings nothing changes.

const rich = (text: string) => ({ root: { type: 'root', direction: null, format: '', indent: 0, version: 1, children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', version: 1, text }] }] } })
const link = (label: string, url: string) => ({ link: { type: 'custom', url, label } })
const settings = {
  footerText: rich('About us'),
  email: 'post@example.com',
  address: { street: 'Gate 1', postalCode: '0161', city: 'Oslo' },
  copyright: '© 2026 All rights reserved.',
  footerColumns: [
    { heading: 'Menu', links: [link('About', 'https://example.com/about')] },
    { text: rich('Subscribe to our newsletter') },
  ],
  legalLinks: [link('Privacy Policy', 'https://example.com/privacy'), link('Cookie Policy', 'https://example.com/cookies')],
} as never
const html = (look?: ThemeTokens['footer']) => renderToStaticMarkup(createElement(Footer, { site: DEFAULT_SITE, locale: DEFAULT_LOCALE, settings, look }))

test('by default the logo heads the first column, the contact details show and the bottom is a ruled bar', () => {
  const h = html()
  assert.match(h, /<div><a[^>]*site-footer-logo[\s\S]*About us[\s\S]*Gate 1[\s\S]*post@example.com/)
  assert.match(h, /border-t[\s\S]*© 2026 All rights reserved\.[\s\S]*<ul[\s\S]*Privacy Policy/)
  assert.doesNotMatch(h, /site-footer-line/)
})

test('above: the logo has a row of its own over the text and columns', () => {
  const h = html({ layout: 'above' })
  assert.match(h, /<footer[^>]*><div class="wrap-wide[^"]*"><a[^>]*site-footer-logo[\s\S]*<\/a><\/div><div[^>]*grid/)
  assert.match(h, /--footer-cols:2fr minmax\(0, 1fr\) minmax\(0, 1.5fr\)/)
})

test('line: copyright and links on one line split by «|», with no rule; contact hidden on request', () => {
  const h = html({ bottom: 'line', contact: 'hide' })
  assert.match(h, /site-footer-line[\s\S]*© 2026 All rights reserved\.[\s\S]*Privacy Policy[\s\S]*aria-hidden="true">\|<[\s\S]*Cookie Policy/)
  assert.doesNotMatch(h, /border-t/)
  assert.doesNotMatch(h, /Gate 1|post@example.com/)
  assert.match(h, /About us/)
})

test('a column with a text and no heading is a plain block; one with links is a named nav', () => {
  const h = html()
  assert.match(h, /<nav aria-label="Menu"><h2[^>]*>Menu<\/h2>/)
  assert.match(h, /<div><div class="t-small[^"]*">[\s\S]*Subscribe to our newsletter/)
  assert.equal((h.match(/<h2/g) ?? []).length, 1)
})

test('the theme check refuses unknown footer values, and «Utseende» sets each option over theme.json', () => {
  assert.throws(() => validateTheme({ footer: { layout: 'top' } } as never), /footer.layout must be side, above/)
  assert.throws(() => validateTheme({ footer: { bottom: 'x' } } as never), /footer.bottom must be bar, line/)
  const base = { footer: { tone: 'light', layout: 'side' } } as never
  const merged = mergeAppearance(base, { footer: { layout: 'above', bottom: 'line', contact: null } } as never)
  assert.deepEqual(merged.footer, { tone: 'light', layout: 'above', bottom: 'line' })
})
