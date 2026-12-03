import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { HeaderClient } from '../../src/components/header/HeaderClient'
import { t } from '../../src/lib/i18n'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'
import { tokenProblems, tokensToCss } from '../../src/lib/theme-tokens'

// theme.json `header.layout` (bar, menu, centered) and `motion` (none, fade).

test('header.layout and motion take only their known values', () => {
  assert.deepEqual(tokenProblems({ header: { layout: 'menu' }, motion: 'fade' }), [])
  const problems = tokenProblems({ header: { layout: 'burger' }, motion: 'spin' })
  assert.ok(problems.includes('header.layout must be bar, menu, centered'), problems.join(' | '))
  assert.ok(problems.includes('motion must be none, fade'), problems.join(' | '))
})

test('motion fade: sections fade in with CSS only, never with reduced motion; none adds nothing', () => {
  const css = tokensToCss({ motion: 'fade' })
  assert.match(css, /@keyframes kit-fade/)
  // The animation sits inside both guards, so without support or with reduced motion nothing moves.
  const guarded = css.slice(css.indexOf('@media (prefers-reduced-motion:no-preference)'))
  assert.match(guarded, /^@media \(prefers-reduced-motion:no-preference\)\{@supports \(animation-timeline:view\(\)\)\{main section/)
  assert.match(guarded, /animation:kit-fade[^}]*animation-timeline:view\(\)/) // timeline after the shorthand
  assert.equal(tokensToCss({ motion: 'none' }), '')
  assert.equal(tokensToCss({}), '')
})

const header = (layout?: 'bar' | 'menu' | 'centered') =>
  renderToStaticMarkup(
    createElement(HeaderClient, {
      site: DEFAULT_SITE,
      locale: DEFAULT_LOCALE,
      nav: [{ label: 'Om oss', href: 'https://example.com/om-oss', children: [] }],
      contact: { href: 'https://example.com/kontakt', label: 'Kontakt' },
      alternateHref: null,
      strings: t(DEFAULT_LOCALE),
      layout,
    }),
  )

const mainNav = `aria-label="${t(DEFAULT_LOCALE).mainNav}"`
const menuButton = (html: string) => html.match(/<button[^>]*aria-controls="mobile-menu"[^>]*>/)![0]
const overlay = (html: string) => html.match(/<div[^>]*id="mobile-menu"[^>]*>/)![0]

test('bar (the default): menu in the row on large screens, Menu button and overlay only on small', () => {
  const html = header()
  assert.match(html, new RegExp(`${mainNav}[^>]*class="hidden lg:block"`))
  assert.match(menuButton(html), /lg:hidden/)
  assert.match(overlay(html), /lg:hidden/)
})

test('menu: logo and a Menu button on every screen; links, contact and language only in the overlay', () => {
  const html = header('menu')
  assert.doesNotMatch(menuButton(html), /lg:hidden/)
  assert.doesNotMatch(overlay(html), /lg:hidden/)
  assert.match(overlay(html), /role="dialog"/)
  const bar = html.slice(0, html.indexOf('id="mobile-menu"'))
  assert.doesNotMatch(bar, /Om oss/)
  assert.doesNotMatch(bar, /Kontakt/)
})

test('centered: logo in the middle column, the menu in its own row under it', () => {
  const html = header('centered')
  assert.match(html, /lg:grid-cols-\[1fr_auto_1fr\]/)
  assert.match(html, /lg:justify-self-center/)
  const row = html.indexOf('lg:grid-cols-')
  const nav = html.indexOf(mainNav)
  const navRow = html.lastIndexOf('border-t', nav)
  assert.ok(row < navRow && navRow < nav, 'the menu is in a row after the logo row')
  assert.match(menuButton(html), /lg:hidden/)
})
