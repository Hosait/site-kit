import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { EditLayer } from '../../src/components/visual-editor/EditLayer'
import { clearEditHintCookie, editHintCookie, editorHref, readEditHint, sectionFromQuery } from '../../src/lib/visual-editor/edit-on-page'

// Editing while browsing: an editor signed in to the admin sees a pencil on each section of the
// live page, which opens the visual editor with that section selected. Visitors get nothing: the
// overlay loads only when the admin has left its hint cookie, and the admin checks access anyway.

test('the hint cookie holds only the admin language, and is read back from document.cookie', () => {
  assert.equal(editHintCookie('en', true), 'kit-editor=en; Path=/; Max-Age=2592000; SameSite=Lax; Secure')
  assert.equal(editHintCookie('nb', false), 'kit-editor=nb; Path=/; Max-Age=2592000; SameSite=Lax')
  assert.equal(clearEditHintCookie(), 'kit-editor=; Path=/; Max-Age=0; SameSite=Lax')
  assert.equal(readEditHint('a=1; kit-editor=en; b=2'), 'en')
  assert.equal(readEditHint('kit-editor=nb'), 'nb')
  assert.equal(readEditHint('kit-editor=xx'), 'nb')
  assert.equal(readEditHint('kit-editor=; other=1'), null)
  assert.equal(readEditHint('my-kit-editor=en'), null)
  assert.equal(readEditHint(''), null)
})

test('a page opens in the visual editor at the section; an article opens its form', () => {
  assert.equal(editorHref({ kind: 'page', id: 12, locale: 'en', section: 3 }), '/admin/visual/pages/12?locale=en&section=3')
  assert.equal(editorHref({ kind: 'page', id: 12, locale: 'no' }), '/admin/visual/pages/12?locale=no')
  assert.equal(editorHref({ kind: 'article', id: 7, locale: 'en' }), '/admin/collections/articles/7?locale=en')
  assert.equal(editorHref({ kind: 'search', id: 1, locale: 'en' }), null)
  assert.equal(editorHref({ kind: 'page', id: Number.NaN, locale: 'en' }), null)
})

test('the editor takes ?section= as a whole number, and ignores anything else', () => {
  assert.equal(sectionFromQuery('3'), 3)
  assert.equal(sectionFromQuery('0'), 0)
  assert.equal(sectionFromQuery(['2', '5']), 2)
  for (const bad of ['x', '-1', '1.5', '', undefined, null]) assert.equal(sectionFromQuery(bad), null)
})

const layer = (hidden: boolean, kind = 'page') =>
  renderToStaticMarkup(
    createElement(EditLayer, { kind, id: 12, locale: 'en', lang: 'en', hidden, onToggle: () => {}, boxes: [{ i: 0, top: 100, right: 900 }, { i: 2, top: 700, right: 1200 }] }),
  )

test('each marked section gets a pencil (44 px) linking to its place in the editor', () => {
  const h = layer(false)
  assert.match(h, /href="\/admin\/visual\/pages\/12\?locale=en&amp;section=0"[^>]*aria-label="Edit section 1"/)
  assert.match(h, /href="\/admin\/visual\/pages\/12\?locale=en&amp;section=2"[^>]*aria-label="Edit section 3"/)
  assert.match(h, /top:108px;left:848px/)
  assert.match(h, /href="\/admin\/visual\/pages\/12\?locale=en"[^>]*>[^<]*<span>Edit page<\/span>/)
  assert.match(h, /aria-pressed="false"[^>]*>Hide edit buttons</)
})

test('hidden: the pencils go, the bar stays to bring them back; an article has the bar only', () => {
  const h = layer(true)
  assert.doesNotMatch(h, /section=/)
  assert.match(h, /aria-pressed="true"[^>]*>Show edit buttons</)
  const a = layer(false, 'article')
  assert.doesNotMatch(a, /section=/)
  assert.match(a, /href="\/admin\/collections\/articles\/12\?locale=en"/)
})
