import assert from 'node:assert/strict'
import { test } from 'node:test'

import { appearanceProblems, mergeAppearance, withLookDefault } from '../../src/lib/appearance'
import { appearanceGuard, canChangeAppearance } from '../../src/collections/Appearance'
import type { Theme } from '../../src/lib/theme'

// «Utseende for nettstedet»: the design tokens editors can change in the admin. site/theme.json
// stays the default; a filled field in the global wins, an empty one keeps theme.json's value.

const base: Theme = {
  colors: { ink: '#1f1e1d', brand: '#567586', brandText: '#4a6678', brandDark: '#34495a', tint: '#dbe2e8', muted: '#f8f8f8', highlight: '#b0144f', background: '#ffffff' },
  radius: { button: '0px', card: '0px' },
  logo: { src: '/brand/logo.svg', width: 120, height: 40 },
  typography: { body: { size: '1.0625rem', lineHeight: '1.65' }, h2: { size: '2rem', weight: 600 } },
  header: { layout: 'bar' },
  blocks: { stats: 'ruled' },
}

test('without «Utseende» the site is drawn from theme.json as before', () => {
  assert.deepEqual(mergeAppearance(base, null), base)
  assert.deepEqual(mergeAppearance(base, {}), base)
})

test('a filled field wins; an empty one keeps theme.json', () => {
  const t = mergeAppearance(base, {
    colors: { brand: '#a5b6c6', ink: '', tint: null },
    radius: { card: '0.5rem', button: null },
    typography: { body: { size: '1.7rem', lineHeight: null }, figure: { family: 'accent', size: '7.7rem', weight: null } },
    header: { layout: 'menu' },
    motion: 'fade',
    blocks: { stats: 'boxed', articleFeed: null },
  })
  assert.equal(t.colors.brand, '#a5b6c6')
  assert.equal(t.colors.ink, '#1f1e1d')
  assert.equal(t.colors.tint, '#dbe2e8')
  assert.deepEqual(t.radius, { button: '0px', card: '0.5rem' })
  assert.deepEqual(t.typography?.body, { size: '1.7rem', lineHeight: '1.65' })
  assert.deepEqual(t.typography?.h2, { size: '2rem', weight: 600 })
  assert.deepEqual(t.typography?.figure, { family: 'accent', size: '7.7rem' })
  assert.deepEqual(t.header, { layout: 'menu' })
  assert.equal(t.motion, 'fade')
  assert.deepEqual(t.blocks, { stats: 'boxed' })
  assert.equal(base.colors.brand, '#567586') // theme.json itself is untouched
  assert.equal(mergeAppearance(base, { motion: 'none' }).motion, 'none') // «none» is a choice, not empty
})

test('problems are named in Norwegian: unreadable text, and values the theme check refuses', () => {
  assert.deepEqual(appearanceProblems(base), [])
  const p = appearanceProblems(mergeAppearance(base, { colors: { ink: '#dddddd' }, typography: { h2: { size: 'big' } } }))
  assert.ok(p.some((x) => /^«Tekst» på «Bakgrunn»: 1,\d\d:1, må være minst 4,5:1$/.test(x)), p.join(' | '))
  assert.ok(p.some((x) => /^Ugyldig verdi: typography\.h2\.size/.test(x)), p.join(' | '))
})

test('a block on «auto» gets the site look; a look of its own stays', () => {
  assert.deepEqual(withLookDefault({ blockType: 'stats', look: 'auto' }, { stats: 'boxed' }), { blockType: 'stats', look: 'boxed' })
  assert.deepEqual(withLookDefault({ blockType: 'stats' }, { stats: 'boxed' }), { blockType: 'stats', look: 'boxed' })
  assert.deepEqual(withLookDefault({ blockType: 'stats', look: 'plain' }, { stats: 'boxed' }), { blockType: 'stats', look: 'plain' })
  const hero = { blockType: 'hero' }
  assert.equal(withLookDefault(hero, { stats: 'boxed' }), hero)
  const stats = { blockType: 'stats', look: 'auto' }
  assert.equal(withLookDefault(stats, undefined), stats)
})

test('only an admin or a publisher may change the look of the site; with several sites only an admin', () => {
  const who = (role: string) => ({ role }) as never
  assert.equal(canChangeAppearance(who('admin'), true), true)
  assert.equal(canChangeAppearance(who('publisher'), true), true)
  assert.equal(canChangeAppearance(who('editor'), true), false)
  assert.equal(canChangeAppearance(who('reviewer'), true), false)
  assert.equal(canChangeAppearance(null, true), false)
  // One theme serves every site, so a publisher of one site may not change the others.
  assert.equal(canChangeAppearance(who('publisher'), false), false)
  assert.equal(canChangeAppearance(who('admin'), false), true)
})

test('a draft may be saved with any colours; publishing is refused while text would be hard to read', async () => {
  const guard = appearanceGuard(base)
  const unreadable = { colors: { ink: '#dddddd' } }
  assert.deepEqual(await guard({ data: { ...unreadable, _status: 'draft' } } as never), { ...unreadable, _status: 'draft' })
  await assert.rejects(guard({ data: { ...unreadable, _status: 'published' } } as never), /«Tekst» på «Bakgrunn»/)
  const fine = { colors: { brand: '#34495a' }, _status: 'published' }
  assert.deepEqual(await guard({ data: fine } as never), fine)
})

test('the footer tone and the page title from the global win; empty keeps theme.json', () => {
  const withBase: Theme = { ...base, footer: { tone: 'dark' }, pageTitle: 'plain' }
  const t = mergeAppearance(withBase, { footer: { tone: 'light' }, pageTitle: 'band' })
  assert.deepEqual(t.footer, { tone: 'light' })
  assert.equal(t.pageTitle, 'band')
  const kept = mergeAppearance(withBase, { footer: { tone: null }, pageTitle: '' })
  assert.deepEqual(kept.footer, { tone: 'dark' })
  assert.equal(kept.pageTitle, 'plain')
})

test('article settings from the global win field by field', () => {
  const withBase: Theme = { ...base, article: { layout: 'stacked', related: 'show' } }
  const t = mergeAppearance(withBase, { article: { layout: 'aside', related: null } })
  assert.deepEqual(t.article, { layout: 'aside', related: 'show' })
})

test('widths, margins, section spacing, buttons, cards and links: filled fields win, empty ones keep theme.json', () => {
  const withTokens: Theme = { ...base, containers: { text: '40rem', content: '70rem' }, spacing: { s: '1rem', m: '2rem' }, link: { underline: true, color: 'text' } }
  const t = mergeAppearance(withTokens, {
    containers: { text: '45rem', content: '', gutter: '1.5rem', gutterMobile: null },
    spacing: { m: '2.5rem', xl: '8rem' },
    button: { paddingX: '2rem', weight: 600, transform: 'uppercase', paddingY: null },
    card: { shadow: 'md', borderWidth: '' },
    link: { underline: 'no', color: 'brand' },
  })
  assert.deepEqual(t.containers, { text: '45rem', content: '70rem', gutter: '1.5rem' })
  assert.deepEqual(t.spacing, { s: '1rem', m: '2.5rem', xl: '8rem' })
  assert.deepEqual(t.button, { paddingX: '2rem', weight: 600, transform: 'uppercase' })
  assert.deepEqual(t.card, { shadow: 'md' })
  // «Merkefargen» takes theme.json's text colour for links away; «Ikke understreket» is a choice.
  assert.deepEqual(t.link, { underline: false })
  assert.deepEqual(mergeAppearance(withTokens, { link: { underline: null, color: null } }).link, { underline: true, color: 'text' })
  assert.deepEqual(mergeAppearance(base, { link: { color: 'text' } }).link, { color: 'text' })
  assert.equal(mergeAppearance(base, { link: { color: 'brand' } }).link, undefined)
})

test('a measured token the theme check refuses blocks publishing', () => {
  assert.ok(appearanceProblems(mergeAppearance(base, { spacing: { m: '3em' } })).some((p) => /spacing\.m/.test(p)))
})
