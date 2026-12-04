import assert from 'node:assert/strict'
import { test } from 'node:test'

import { pageBlocks } from '../../src/blocks/configs'
import { appearanceProblems, mergeAppearance, type AppearanceData } from '../../src/lib/appearance'
import { validateTheme } from '../../src/lib/theme'
import { buildEditorConfig } from '../../src/lib/visual-editor/schema'
import { appearanceBody, BUTTON_SHAPES, familyOf, slotsWithFont, withFamily } from '../../src/lib/visual-editor/style'

// C1/C2: the visual editor's Enkel mode and its «Stil» panel, which writes the
// «Utseende for nettstedet» draft (src/lib/appearance.ts).

const base = validateTheme({
  colors: { ink: '#1f1e1d', brand: '#567586', brandText: '#4a6678', brandDark: '#34495a', tint: '#dbe2e8', muted: '#f8f8f8', highlight: '#b0144f', background: '#ffffff' },
  radius: { button: '6px', card: '12px' },
  logo: { src: '/brand/logo.svg', width: 120, height: 40 },
  typography: { h2: { family: 'display' } },
})

test('a font choice sets every text style of its role, and leaves the others alone', () => {
  const draft = withFamily<AppearanceData>({ typography: { h2: { size: '2rem' } } }, 'headings', 'display')
  for (const key of ['display', 'h2', 'h3', 'h4', 'h5'] as const) assert.equal(draft.typography?.[key]?.family, 'display', key)
  assert.equal(draft.typography?.h2?.size, '2rem')
  assert.equal(draft.typography?.eyebrow, undefined)
  assert.equal(familyOf(mergeAppearance(base, draft), 'headings'), 'display')
  assert.equal(familyOf(mergeAppearance(base, withFamily(draft, 'figures', 'accent')), 'figures'), 'accent')
  // Nothing chosen: the slot theme.json gives, else the text font.
  assert.equal(familyOf(base, 'labels'), 'text')
})

test('only font slots with a typeface are offered: from site/fonts.ts or uploaded', () => {
  assert.deepEqual(slotsWithFont(['text'], null), ['text'])
  assert.deepEqual(slotsWithFont(['text'], { accent: [{ file: 3, weight: '400', style: 'normal' }], display: [] }), ['text', 'accent'])
  assert.deepEqual(slotsWithFont(['text', 'display'], { accent: null }), ['text', 'display'])
})

test('button shapes are lengths the theme check accepts', () => {
  for (const shape of BUTTON_SHAPES) {
    assert.deepEqual(appearanceProblems(mergeAppearance(base, { radius: { button: shape.value } })), [], shape.label)
  }
})

test('the draft is sent back without Payload bookkeeping', () => {
  const body = appearanceBody({ id: 1, globalType: 'appearance', createdAt: 'x', updatedAt: 'y', _status: 'draft', colors: { brand: '#000000' }, motion: null })
  assert.deepEqual(body, { colors: { brand: '#000000' }, motion: null })
})

test('blocks with looks show them as pictures in the visual editor', () => {
  const config = buildEditorConfig(pageBlocks)
  for (const slug of ['stats', 'articleFeed', 'logoWall', 'cards']) {
    assert.ok(config.blocks[slug]?.variants.includes('look'), slug)
  }
})
