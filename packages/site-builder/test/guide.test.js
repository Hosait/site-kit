import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { guide, guideFrom, scaleOf, spacingUnit } from '../src/guide.js'

const page = (colors) => ({
  url: 'https://www.example.com/',
  desktop: {
    type: {
      display: { size: 48, family: 'Brand Grotesk', generic: 'sans-serif' },
      body: { size: 16, family: 'Brand Serif', generic: 'serif' },
    },
    header: { height: 72, sticky: true },
    ...(colors ? { colors } : {}),
  },
})

const styleJson = (colors = { bg: [['rgb(255, 255, 255)', 600], ['rgb(222, 232, 252)', 300], ['rgba(0, 0, 0, 0.5)', 100]], text: [['rgb(107, 114, 128)', 900], ['rgb(37, 99, 235)', 100]], action: [['rgb(37, 99, 235)', 10]] }) => ({
  version: 1,
  source: 'https://www.example.com/',
  measuredAt: '2026-12-01T10:00:00.000Z',
  tokens: {},
  fonts: {
    text: { name: 'Brand Serif', lookAlike: { family: 'Source Serif 4', package: '@fontsource-variable/source-serif-4' } },
    display: { name: 'Brand Grotesk', lookAlike: { family: 'Work Sans', package: '@fontsource-variable/work-sans' } },
  },
  templates: {},
  pages: [page(colors), page(colors)],
  notes: [],
})

const draft = () => ({
  theme: {
    colors: { ink: '#616774', brand: '#2563eb', brandText: '#2563eb', brandDark: '#1a45a5', tint: '#dee8fc', muted: '#f4f5f7', highlight: '#b0144f', background: '#ffffff' },
    radius: { button: '0rem', card: '1rem' },
    typography: {
      body: { size: '1rem', sizeMobile: '1rem', lineHeight: '1.5', weight: 400 },
      h3: { size: '1.5rem', lineHeight: '1.2', weight: 400 },
      h2: { size: '2.25rem', lineHeight: '1.15', weight: 400 },
      display: { size: '3.375rem', lineHeight: '1.1', weight: 400, transform: 'uppercase', family: 'display' },
    },
    containers: { content: '75rem', text: '40rem' },
    spacing: { s: '1rem', m: '2rem', l: '4rem', xl: '6rem' },
    button: { paddingX: '1.5rem', paddingY: '0.75rem', weight: 600, transform: 'uppercase' },
    card: { radius: '0rem', shadow: 'none', borderWidth: '1px' },
    link: { underline: true },
    header: { layout: 'menu' },
    motion: 'fade',
  },
  fonts: {},
  notes: ['ink darkened from #6b7280 to #616774 for 4.5:1 contrast', 'no logo found: add public/brand/logo.svg by hand'],
})

test('palette: colours as painted, by share of each use, matched to the theme roles', () => {
  const g = guideFrom(styleJson(), draft())
  const white = g.palette.find((p) => p.hex === '#ffffff')
  assert.equal(white.background, 0.67)
  assert.equal(white.role, 'background')
  const blue = g.palette.find((p) => p.hex === '#2563eb')
  assert.equal(blue.action, 1)
  assert.equal(blue.text, 0.1)
  assert.equal(blue.role, 'brand')
  // The old text grey was darkened for contrast: it is still ink's original.
  assert.equal(g.palette.find((p) => p.hex === '#6b7280').role, 'ink')
  // Half-transparent paint is not a colour of the design.
  assert.equal(g.palette.some((p) => p.hex === '#000000'), false)
})

test('colours: every role with the original it had before it was darkened', () => {
  const g = guideFrom(styleJson(), draft())
  assert.deepEqual(g.colors.ink, { value: '#616774', original: '#6b7280' })
  assert.deepEqual(g.colors.brand, { value: '#2563eb' })
})

test('fonts: each role with its look-alike and the type styles that use it', () => {
  const g = guideFrom(styleJson(), draft())
  assert.equal(g.fonts.text.name, 'Brand Serif')
  assert.equal(g.fonts.text.generic, 'serif')
  assert.deepEqual(g.fonts.text.styles, ['body', 'h3', 'h2'])
  assert.deepEqual(g.fonts.display.styles, ['display'])
  assert.equal(g.fonts.display.lookAlike.family, 'Work Sans')
})

test('scaleOf: the step between heading sizes and the classic scale it is closest to', () => {
  assert.deepEqual(scaleOf({ body: { size: '1rem' }, h3: { size: '1.5rem' }, h2: { size: '2.25rem' }, display: { size: '3.375rem' } }), { base: 16, ratio: 1.5, name: 'perfect fifth' })
  assert.deepEqual(scaleOf({ body: { size: '1rem' }, h2: { size: '1.7rem' }, display: { size: '3rem' } }), { base: 16, ratio: 1.73, name: null })
  assert.equal(scaleOf({ body: { size: '1rem' } }), null)
})

test('spacingUnit: the grid section spacing keeps to', () => {
  assert.equal(spacingUnit(['1rem', '2rem', '4.5rem']), 8)
  assert.equal(spacingUnit(['1.25rem', '1.75rem', '4.5rem']), 4)
  assert.equal(spacingUnit(['1.3rem', '2rem']), null)
  assert.equal(spacingUnit([]), null)
})

test('rules: in Norwegian and English, from what was measured', () => {
  const g = guideFrom(styleJson(), draft())
  const all = g.rules.map((r) => r.nb).join('\n')
  assert.match(all, /4,5:1/)
  assert.match(all, /#6b7280.*#616774/)
  assert.match(all, /STORE BOKSTAVER/)
  assert.match(all, /1rem \/ 2rem \/ 4rem \/ 6rem/)
  assert.match(all, /understreket/)
  assert.ok(g.rules.every((r) => (r.kind === 'do' || r.kind === 'dont') && r.nb && r.en))
  assert.ok(g.rules.some((r) => r.kind === 'dont' && /skygge/.test(r.nb)))
})

test('the rest of the record: source, layout, components, motion, notes', () => {
  const g = guideFrom(styleJson(), draft())
  assert.equal(g.version, 1)
  assert.equal(g.source, 'https://www.example.com/')
  assert.equal(g.measuredAt, '2026-12-01T10:00:00.000Z')
  assert.deepEqual(g.layout.header, { layout: 'menu', height: 72, sticky: true })
  assert.equal(g.layout.containers.text, '40rem')
  assert.deepEqual(g.spacing, { steps: { s: '1rem', m: '2rem', l: '4rem', xl: '6rem' }, unit: 8 })
  assert.equal(g.components.button.transform, 'uppercase')
  assert.equal(g.components.radius.card, '1rem')
  assert.equal(g.motion, 'fade')
  assert.deepEqual(g.notes, ['no logo found: add public/brand/logo.svg by hand'])
})

test('older measurements without colour samples: the palette is the theme roles alone', () => {
  const g = guideFrom(styleJson(null), draft())
  assert.equal(g.palette.length, 8)
  assert.ok(g.palette.every((p) => p.role && p.background === null))
})

test('guide: writes design-guide.json from style.json and theme.draft.json, offline', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'))
  fs.writeFileSync(path.join(dir, 'style.json'), JSON.stringify(styleJson()))
  fs.writeFileSync(path.join(dir, 'theme.draft.json'), JSON.stringify(draft()))
  const g = guide(dir)
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'design-guide.json'), 'utf8')), g)
  fs.rmSync(path.join(dir, 'style.json'))
  fs.rmSync(path.join(dir, 'theme.draft.json'))
  assert.throws(() => guide(dir), /theme.draft.json/)
})
