import assert from 'node:assert/strict'
import { test } from 'node:test'

import { guideUpdate, type DesignGuideRecord } from '../../src/lib/design-guide/types'
import { contrastOf, differences, lengthLabel, measures, px, typeStyle } from '../../src/lib/design-guide/view'
import type { Theme } from '../../src/lib/theme'
import { validateSitePlan } from '../../src/lib/site-plan/validate'
import { minimalPlan } from '../helpers/site'

// «Designmanual»: what the move measured on the old site, imported from the plan's designGuide.

const record = (): DesignGuideRecord => ({
  version: 1,
  source: 'https://www.example.com/',
  colors: { ink: { value: '#616774', original: '#6b7280' } },
  rules: [
    { kind: 'do', nb: 'Lenker er understreket.', en: 'Links are underlined.' },
    { kind: 'dont', nb: 'Ingen skygge på kort.', en: 'No shadows on cards.' },
  ],
})

test('an import writes the measured record and, while the manual has none, its rules in the admin language', () => {
  assert.deepEqual(guideUpdate(null, record(), 'nb'), {
    original: record(),
    rules: [
      { kind: 'do', text: 'Lenker er understreket.' },
      { kind: 'dont', text: 'Ingen skygge på kort.' },
    ],
  })
  assert.equal(guideUpdate({ rules: [] }, record(), 'en').rules?.[0].text, 'Links are underlined.')
})

test('a later import refreshes the record and keeps the rules editors wrote', () => {
  const update = guideUpdate({ rules: [{ kind: 'do', text: 'Vår egen regel.' }], intro: 'Hei' }, record(), 'nb')
  assert.deepEqual(update, { original: record() })
})

test('the plan takes a design guide: version 1, rules in both languages, the rest as measured', () => {
  const p = minimalPlan()
  p.designGuide = { ...record(), palette: [{ hex: '#ffffff', background: 1, text: 0, action: 0, role: 'background' }] }
  assert.equal(validateSitePlan(p).ok, true, JSON.stringify(validateSitePlan(p)))
  p.designGuide = { version: 2 }
  assert.equal(validateSitePlan(p).ok, false)
  p.designGuide = { version: 1, rules: [{ kind: 'maybe', nb: 'x', en: 'x' }] }
  assert.equal(validateSitePlan(p).ok, false)
})

// The view: values as the site draws them, and the new site against the old.

const theme: Theme = {
  colors: { ink: '#616774', brand: '#2563eb', brandText: '#2563eb', brandDark: '#1a45a5', tint: '#dee8fc', muted: '#f4f5f7', highlight: '#b0144f', background: '#ffffff' },
  radius: { button: '0rem', card: '1rem' },
  logo: { src: '/brand/logo.svg', width: 120, height: 40 },
  typography: { body: { size: '1.0625rem', lineHeight: '1.6' }, h2: { size: '2rem', weight: 600 } },
  spacing: { m: '2rem' },
}

test('px and lengthLabel read px and rem', () => {
  assert.equal(px('1.25rem'), 20)
  assert.equal(px('12px'), 12)
  assert.equal(px('auto'), null)
  assert.equal(lengthLabel('1.25rem'), '1.25rem · 20 px')
  assert.equal(lengthLabel('12px'), '12px')
})

test('type styles and measures: the theme over the kit defaults', () => {
  assert.deepEqual(typeStyle(theme, 'h2'), { size: '2rem', sizeMobile: undefined, lineHeight: '1.1675', letterSpacing: '-0.04em', weight: 600 })
  assert.equal(typeStyle(theme, 'h3').size, '2rem') // the kit's
  const m = measures(theme)
  assert.equal(m.spacing.m, '2rem')
  assert.equal(m.spacing.l, '5rem')
  assert.equal(m.containers.text, '40rem')
  assert.equal(m.card.radius, '1rem')
})

test('contrast: the text and background pairs the kit draws with a colour', () => {
  assert.deepEqual(contrastOf(theme, 'tint').map((c) => `${c.fg}/${c.bg}`), ['ink/tint', 'brandDark/tint', 'tint/ink', 'tint/brandDark'])
  assert.ok(contrastOf(theme, 'tint').every((c) => c.ok))
  assert.deepEqual(contrastOf(theme, 'background').map((c) => `${c.fg}/${c.bg}`), ['ink/background', 'brandText/background', 'highlight/background'])
  assert.equal(contrastOf({ ...theme, colors: { ...theme.colors, ink: '#cccccc' } }, 'ink')[0].ok, false)
})

test('differences: what the new site draws otherwise than the old one, by group', () => {
  const d = differences({ ...record(), type: { h2: { size: '2rem', weight: 400 } }, spacing: { steps: { m: '2rem', l: '4.5rem' }, unit: 4 }, motion: 'fade' }, theme)
  assert.deepEqual(d, [
    { group: 'color', key: 'ink', was: '#6b7280', now: '#616774' },
    { group: 'type', key: 'h2.weight', was: '400', now: '600' },
    { group: 'spacing', key: 'l', was: '4.5rem', now: '5rem' },
    { group: 'motion', key: 'motion', was: 'fade', now: 'none' },
  ])
  assert.deepEqual(differences(null, theme), [])
})
