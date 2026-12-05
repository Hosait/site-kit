import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { containerWidths, designDiff, fontRoles, headerLayout, heroPanelToken, lookAlike, motionFrom, paddingOf, ratioOf, rem, spacingScale, style, tokensFrom, typeToken } from '../src/style.js'

// Lengths and values as Site Kit's theme check accepts them (src/lib/theme-tokens.ts).
const LENGTH = /^\d+(\.\d+)?(px|rem)$/
const SIGNED = /^-?\d+(\.\d+)?(px|rem|em)$/
const LINE_HEIGHT = /^\d+(\.\d+)?(px|rem)?$/

const probe = (over = {}) => ({
  type: {
    display: { size: 64, lineHeight: 67.2, weight: 700, letterSpacing: -2.56, transform: 'none' },
    h2: { size: 48, lineHeight: 56, weight: 650, letterSpacing: 0, transform: 'none' },
    body: { size: 17, lineHeight: 27.2, weight: 400, letterSpacing: 0, transform: 'none' },
  },
  containers: [[1152, 6], [1408, 3], [704, 2]],
  textWidth: 640,
  sections: [{ tag: 'section', paddingTop: 64, paddingBottom: 64 }, { tag: 'section', paddingTop: 96, paddingBottom: 96 }, { tag: 'div', fullWidth: true, paddingTop: 64, paddingBottom: 63 }, { tag: 'div', fullWidth: false, paddingTop: 8, paddingBottom: 20 }],
  button: { paddingX: 24, paddingY: 10, weight: 500, transform: 'uppercase', borderWidth: 1, radius: 5 },
  card: { radius: 8, blur: 6, borderWidth: 0, shadow: true },
  linkUnderline: true,
  header: { height: 80, sticky: true },
  width: 1440,
  ...over,
})
const mobile = () => probe({ type: { display: { size: 40, lineHeight: 42, weight: 700, letterSpacing: -1.6, transform: 'none' }, h2: { size: 48, lineHeight: 56, weight: 650, letterSpacing: 0, transform: 'none' } } })

test('rem always has a leading digit', () => {
  assert.equal(rem(5), '0.3125rem')
  assert.equal(rem(1152), '72rem')
})

test('a heading becomes a typography token in the units the kit accepts', () => {
  const t = typeToken(probe().type.display, mobile().type.display)
  assert.deepEqual(t, { size: '4rem', sizeMobile: '2.5rem', lineHeight: '1.05', weight: 700, letterSpacing: '-0.04em' })
  assert.equal(typeToken(probe().type.h2, mobile().type.h2).sizeMobile, undefined) // same size on mobile
  assert.equal(typeToken(probe().type.h2).weight, 700) // 650 rounds to a step of 100
})

test('container widths: the widest common one is wide, the most common narrower one is content', () => {
  assert.deepEqual(containerWidths([[1152, 6], [1408, 3], [704, 2]]), { content: 1152, wide: 1408 })
  assert.deepEqual(containerWidths([[1200, 9]]), { content: 1200, wide: 1200 })
  assert.deepEqual(containerWidths([[1200, 9], [1600, 1]]), { content: 1200, wide: 1200 }) // a single odd box is not a container
  assert.deepEqual(containerWidths([]), {})
})

test('the spacing scale is the most common paddings, smallest first', () => {
  assert.deepEqual(spacingScale([64, 64, 96, 96, 63, 4, 12]), { m: '4rem', l: '6rem' })
  assert.deepEqual(spacingScale([40, 64, 96, 128, 200]), { s: '2.5rem', m: '4rem', l: '6rem', xl: '8rem' })
  assert.deepEqual(spacingScale([]), {})
})

test('tokens from measured pages pass the kit patterns', () => {
  const { tokens, buttonRadius } = tokensFrom([{ desktop: probe(), mobile: mobile() }, { desktop: probe(), mobile: mobile() }])
  assert.equal(buttonRadius, '0.3125rem')
  // The measured widths are the content inside; the kit's frame adds its side margin (2rem by default).
  assert.deepEqual(tokens.containers, { content: '76rem', wide: '92rem', text: '40rem' })
  assert.deepEqual(tokens.spacing, { m: '4rem', l: '6rem' }) // the inner div's 8/20 px is not section spacing
  assert.deepEqual(tokens.button, { paddingX: '1.5rem', paddingY: '0.625rem', weight: 500, transform: 'uppercase', borderWidth: '1px' })
  assert.deepEqual(tokens.card, { radius: '0.5rem', shadow: 'md' })
  assert.deepEqual(tokens.link, { underline: true })
  for (const t of Object.values(tokens.typography)) {
    for (const k of ['size', 'sizeMobile']) if (t[k]) assert.match(t[k], LENGTH)
    if (t.letterSpacing) assert.match(t.letterSpacing, SIGNED)
    if (t.lineHeight) assert.match(t.lineHeight, LINE_HEIGHT)
    assert.ok(t.weight % 100 === 0)
  }
  for (const v of [...Object.values(tokens.containers), ...Object.values(tokens.spacing), tokens.button.paddingX, tokens.card.radius]) assert.match(v, LENGTH)
})

test('h5 is measured like h4: its own typography token, compared in the design diff', () => {
  const h = (size, weight) => ({ size, lineHeight: size * 1.15, weight, letterSpacing: 0, transform: 'none' })
  const p = probe({ type: { ...probe().type, h4: h(35.52, 400), h5: h(29.6, 600) } })
  const { tokens } = tokensFrom([{ desktop: p }, { desktop: p }])
  assert.equal(tokens.typography.h4.size, '2.22rem')
  assert.equal(tokens.typography.h5.size, '1.85rem')
  assert.equal(tokens.typography.h5.weight, 600)
  assert.match(designDiff(tokens, { typography: { h5: { size: '1.375rem' } } }).join('\n'), /h5: 30 px on the old site, 22 px on the new \(typography\.h5\.size\)/)
})

test('a round button radius stays a pill', () => {
  assert.equal(tokensFrom([{ desktop: probe({ button: { paddingX: 24, paddingY: 10, weight: 500, transform: 'none', borderWidth: 0, radius: 9999 } }) }]).buttonRadius, '9999px')
})

function fakeBrowser(results) {
  const calls = { goto: [] }
  const browser = {
    async newContext({ viewport }) {
      return {
        async route() {}, async routeWebSocket() {}, async close() {},
        async newPage() {
          let url
          return {
            setDefaultTimeout() {}, setDefaultNavigationTimeout() {}, async close() {},
            async goto(u) { url = u; calls.goto.push(u) },
            async waitForLoadState() {},
            async evaluate(fn) { if (fn.name === 'PROBE') return results(url, viewport) },
          }
        },
      }
    },
    async close() {},
  }
  return { calls, launchBrowser: async () => browser }
}

function folder({ draft } = {}) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'style-'))
  fs.writeFileSync(path.join(out, 'inventory.json'), JSON.stringify({ version: 1, source: 'http://127.0.0.1:9/', pages: [] }))
  fs.writeFileSync(path.join(out, 'extract.json'), JSON.stringify({ pages: [{ url: 'http://127.0.0.1:9/about', template: 'tA' }], templates: [{ id: 'tA', examples: ['http://127.0.0.1:9/about'] }] }))
  if (draft) fs.writeFileSync(path.join(out, 'theme.draft.json'), JSON.stringify(draft))
  return out
}

test('style measures home and one page per template, and merges tokens into the theme draft', async () => {
  const out = folder({ draft: { theme: { colors: { ink: '#111111' }, radius: { button: '9999px', card: '1rem' } }, notes: ['ink darkened'] } })
  const fake = fakeBrowser((url, vp) => (vp.width > 500 ? probe({ trailing: 72 }) : mobile()))
  const r = await style(out, { allowPrivate: true, launchBrowser: fake.launchBrowser })
  assert.deepEqual(fake.calls.goto, ['http://127.0.0.1:9/', 'http://127.0.0.1:9/', 'http://127.0.0.1:9/about', 'http://127.0.0.1:9/about'])
  assert.equal(r.templates.tA.sections.length, 4)
  assert.equal(r.templates.tA.trailing, 72) // the space after the last section, for map's last block
  const draft = JSON.parse(fs.readFileSync(path.join(out, 'theme.draft.json'), 'utf8'))
  assert.equal(draft.theme.colors.ink, '#111111') // the colours from `theme` are kept
  assert.equal(draft.theme.radius.button, '0.3125rem')
  assert.equal(draft.theme.typography.display.size, '4rem')
  assert.ok(draft.notes.includes('ink darkened') && draft.notes.some((n) => n.startsWith('style: Header: 80px high')))
  assert.ok(fs.existsSync(path.join(out, 'style.json')))
})

test('style without a browser says so', async () => {
  const noBrowser = async () => { throw Object.assign(new Error('none'), { code: 'NO_PLAYWRIGHT' }) }
  await assert.rejects(style(folder(), { allowPrivate: true, launchBrowser: noBrowser }), /style needs a browser/)
})

// The old site's typefaces: the body text's is the text font; heading families that differ fill
// the display and then the accent slot. Commercial fonts get a free look-alike to suggest.
test('font roles: body is text, other heading families fill display then accent', () => {
  const r = fontRoles({ body: 'Untitled Serif', h2: 'Untitled Serif', h3: 'Trade Gothic LT W04 Roman', h4: 'FranklinGothicDemiCompressed' })
  assert.deepEqual(r.roles, { text: 'Untitled Serif', display: 'Trade Gothic LT W04 Roman', accent: 'FranklinGothicDemiCompressed' })
  assert.deepEqual(r.keys, { h3: 'display', h4: 'accent' })
  assert.deepEqual(fontRoles({ body: 'Inter', display: 'Inter' }), { roles: { text: 'Inter' }, keys: {} })
  assert.deepEqual(fontRoles({}), { roles: {}, keys: {} })
  // Figures come last: a heading family takes display first, a third family for the numbers is accent.
  const abler = fontRoles({ body: 'Untitled Serif', display: 'Trade Gothic LT W04 Roman', figure: 'FranklinGothicDemiCompressed' })
  assert.deepEqual(abler.keys, { display: 'display', figure: 'accent' })
})

test('the big numbers become the figure style, in their own font slot', () => {
  const p = probe()
  p.type = { ...p.type, body: { ...p.type.body, family: 'Untitled Serif', generic: 'serif' }, figure: { size: 123, lineHeight: 98.4, weight: 400, letterSpacing: 0, transform: 'none', family: 'FranklinGothicDemiCompressed', generic: 'sans-serif' } }
  const { tokens, fonts } = tokensFrom([{ desktop: p, mobile: mobile() }])
  assert.equal(tokens.typography.figure.size, '7.6875rem')
  assert.equal(tokens.typography.figure.family, 'display') // the only family besides the text font
  assert.equal(fonts.display.name, 'FranklinGothicDemiCompressed')
  assert.equal(fonts.display.lookAlike.family, 'Barlow Condensed')
})

test('a free look-alike by kind: condensed, mono, serif, gothic/grotesque, else a neutral sans', () => {
  assert.equal(lookAlike('FranklinGothicDemiCompressed').family, 'Barlow Condensed')
  assert.equal(lookAlike('Untitled Serif').family, 'Source Serif 4')
  assert.equal(lookAlike('Tiempos', 'serif').family, 'Source Serif 4')
  assert.equal(lookAlike('Trade Gothic LT W04 Roman').family, 'Work Sans')
  assert.equal(lookAlike('Graphik').family, 'Inter')
  assert.match(lookAlike('Untitled Serif').package, /^@fontsource(-variable)?\/[a-z0-9-]+$/)
})

test('tokens name the font slot of a heading whose family differs from the body text', () => {
  const withFamilies = (p) => ({ ...p, type: { ...p.type, h2: { ...p.type.h2, family: 'Trade Gothic LT W04 Roman', generic: 'sans-serif' }, body: { ...p.type.body, family: 'Untitled Serif', generic: 'serif' }, display: { ...p.type.display, family: 'Untitled Serif', generic: 'serif' } } })
  const { tokens, fonts } = tokensFrom([{ desktop: withFamilies(probe()), mobile: mobile() }])
  assert.equal(tokens.typography.h2.family, 'display')
  assert.equal(tokens.typography.body.family, undefined) // the text font is the default
  assert.equal(fonts.text.name, 'Untitled Serif')
  assert.equal(fonts.text.lookAlike.family, 'Source Serif 4')
  assert.equal(fonts.display.name, 'Trade Gothic LT W04 Roman')
})

// The header layout and motion become theme.json header.layout and motion.
test('header layout: a Menu button with few links is menu, a logo in the middle centered, else bar', () => {
  assert.equal(headerLayout({ links: 2, menuButton: true, logoCenter: 80 }, 1440), 'menu')
  assert.equal(headerLayout({ links: 9, menuButton: true, logoCenter: 80 }, 1440), 'bar') // a full menu with a Menu link
  assert.equal(headerLayout({ links: 7, menuButton: false, logoCenter: 722 }, 1440), 'centered')
  assert.equal(headerLayout({ links: 7, menuButton: false, logoCenter: 120 }, 1440), 'bar')
  assert.equal(headerLayout(null, 1440), null)
})

test('motion fade when at least half the pages hide content below the first screen', () => {
  assert.equal(motionFrom([{ desktop: { reveal: 12 } }, { desktop: { reveal: 0 } }]), 'fade')
  assert.equal(motionFrom([{ desktop: { reveal: 2 } }, { desktop: { reveal: 0 } }]), null)
  assert.equal(motionFrom([]), null)
  // Site Kit's own fade is CSS on a scroll timeline: nothing is hidden on a short page, so it counts by itself.
  assert.equal(motionFrom([{ desktop: { reveal: 0, scrollFade: true } }, { desktop: { reveal: 0, scrollFade: true } }]), 'fade')
})

test('tokens carry the header layout and motion only when they differ from the kit default', () => {
  const abler = probe({ header: { height: 96, sticky: false, links: 2, menuButton: true, logoCenter: 90 }, reveal: 8 })
  const { tokens } = tokensFrom([{ desktop: abler, mobile: mobile() }])
  assert.equal(tokens.header.layout, 'menu')
  assert.equal(tokens.motion, 'fade')
  const plain = tokensFrom([{ desktop: probe(), mobile: mobile() }]).tokens
  assert.equal(plain.header.layout, undefined)
  assert.equal(plain.motion, undefined)
})

test('the header bar: its height, the logo\'s inset from the edge and its height; none of it for a centred header', () => {
  const bar = (height, logoLeft, logoHeight) => ({ height, sticky: true, links: 2, menuButton: true, logoCenter: logoLeft + 32, logoLeft, logoHeight })
  const page = { desktop: probe({ header: bar(65, 18, 29) }), mobile: probe({ header: bar(61, 16, 29), width: 390 }) }
  const { tokens } = tokensFrom([page, page])
  assert.deepEqual(tokens.header, { layout: 'menu', height: '4.0625rem', heightMobile: '3.8125rem', gutter: '1.125rem', gutterMobile: '1rem', logoHeight: '1.8125rem', logoHeightMobile: '1.8125rem' })
  for (const v of Object.values(tokens.header).slice(1)) assert.match(v, LENGTH)
  // A logo far in from the edge is no inset, and a centred header keeps the kit's bar.
  const inset = tokensFrom([{ desktop: probe({ header: bar(65, 300, 29) }), mobile: mobile() }]).tokens
  assert.equal(inset.header.gutter, undefined)
  const centred = tokensFrom([{ desktop: probe({ header: { height: 140, links: 8, logoCenter: 720, logoLeft: 680, logoHeight: 40 } }), mobile: mobile() }]).tokens
  assert.deepEqual(centred.header, { layout: 'centered' })
})

test('a second h1 style on two pages or more is the article title; where those pages start is article.top', () => {
  const band = { size: 42.688, lineHeight: 51.2256, weight: 400, letterSpacing: 0, transform: 'uppercase', family: 'Trade Gothic LT' }
  const title = { size: 42.688, lineHeight: 51.2256, weight: 400, letterSpacing: 0, transform: 'none', family: 'Untitled Serif' }
  const body = { size: 27.104, lineHeight: 36.59, weight: 400, letterSpacing: 0, transform: 'none', family: 'Untitled Serif' }
  const page = (h1, top, topMobile) => ({
    desktop: probe({ type: { display: h1, body }, header: { height: 65, contentTop: top } }),
    mobile: probe({ type: { display: { ...h1, size: 35.128, lineHeight: 42.15 }, body }, header: { height: 61, contentTop: topMobile }, width: 390 }),
  })
  const { tokens } = tokensFrom([page(band, 0, 0), page(band, 0, 0), page(band, 0, 0), page(title, 18, 16), page(title, 18, 16)])
  assert.equal(tokens.typography.display.transform, 'uppercase')
  assert.deepEqual(tokens.typography.title, { size: '2.668rem', sizeMobile: '2.1955rem', lineHeight: '1.2', weight: 400, letterSpacing: '0em', family: 'text' })
  assert.deepEqual(tokens.article, { top: '1.125rem', topMobile: '1rem' })
  // One odd page is no title style.
  const one = tokensFrom([page(band, 0, 0), page(band, 0, 0), page(title, 18, 16)]).tokens
  assert.equal(one.typography.title, undefined)
  assert.equal(one.article, undefined)
})

test('design differences name the token that sets them; a free look-alike in the same role is no difference', () => {
  const old = { typography: { h3: { size: '2.5rem', transform: 'uppercase', family: 'display' }, body: { size: '1rem' } }, header: { layout: 'menu' }, motion: 'fade', button: { transform: 'uppercase' } }
  assert.deepEqual(designDiff(old, old), [])
  assert.deepEqual(designDiff(old, { ...old, typography: { ...old.typography, h3: { ...old.typography.h3, size: '2.375rem' } } }), []) // 38 px: within 12 %
  assert.deepEqual(designDiff(old, { typography: { h3: { size: '1.5rem' }, body: { size: '1rem' } } }), [
    'h3: 40 px on the old site, 24 px on the new (typography.h3.size)',
    'h3: uppercase on the old site, none on the new (typography.h3.transform)',
    'h3: the display font on the old site, the text font on the new (typography.h3.family and site/fonts.ts)',
    'header: menu on the old site, bar on the new (header.layout)',
    'motion: fade on the old site, none on the new (motion)',
    'buttons: uppercase on the old site, none on the new (button.transform)',
  ])
  const figures = { typography: { figure: { size: '7.7rem', family: 'accent' } } }
  assert.deepEqual(designDiff(figures, { typography: { figure: { size: '7.7rem' } } }), [
    'figure: the accent font on the old site, the text font on the new (typography.figure.family and site/fonts.ts)',
  ])
})

test('the side margin is how close the page text and pictures come to the edge; containers add it back', () => {
  const { tokens } = tokensFrom([{ desktop: probe({ gutter: 27, containers: [[1386, 6]] }), mobile: { ...mobile(), gutter: 24 } }])
  assert.deepEqual(tokens.containers, { content: '90rem', wide: '90rem', text: '40rem', gutter: '1.6875rem', gutterMobile: '1.5rem' })
  // Text further in than 6rem is a narrow centred page, not a margin: the kit keeps its own (2rem).
  const narrow = tokensFrom([{ desktop: probe({ gutter: 144, containers: [[1152, 6]] }), mobile: mobile() }]).tokens.containers
  assert.deepEqual(narrow, { content: '76rem', wide: '76rem', text: '40rem' })
})

test('normal letter-spacing is written as 0em, so the kit headings keep none of their own', () => {
  assert.equal(typeToken(probe().type.h2).letterSpacing, '0em')
  assert.equal(typeToken(probe().type.display).letterSpacing, '-0.04em')
})

test('a larger paragraph under a heading is the lead style; links in the text colour become link.color text', () => {
  const lead = { size: 35.52, lineHeight: 40.848, weight: 400, letterSpacing: 0, transform: 'none' }
  const page = { desktop: probe({ linkInText: true, type: { ...probe().type, lead } }), mobile: probe({ width: 390, type: { ...mobile().type, lead: { ...lead, size: 29.22, lineHeight: 33.6 } } }) }
  const { tokens } = tokensFrom([page, page])
  assert.deepEqual(tokens.typography.lead, { size: '2.22rem', sizeMobile: '1.8262rem', lineHeight: '1.15', weight: 400, letterSpacing: '0em' })
  assert.deepEqual(tokens.link, { underline: true, color: 'text' })
  assert.equal(tokensFrom([{ desktop: probe({ linkInText: false }), mobile: mobile() }]).tokens.link.color, undefined)
})

test('a page-title band on two pages or more gives its padding above and below the title', () => {
  const page = (band, bandMobile) => ({ desktop: probe({ band }), mobile: probe({ band: bandMobile, width: 390 }) })
  assert.deepEqual(tokensFrom([page(72, 65), page(72, 65), page(null, null)]).tokens.titleBand, { padding: '4.5rem', paddingMobile: '4.0625rem' })
  assert.equal(tokensFrom([page(72, 65), page(null, null)]).tokens.titleBand, undefined)
})

test('share buttons, the title lift beside the picture and text panels become article and panel tokens', () => {
  const page = (d, m) => ({ desktop: probe(d), mobile: probe({ ...m, width: 390 }) })
  const { tokens } = tokensFrom([
    page({ share: { size: 50, gap: 9 }, titleLift: 45 }, { share: { size: 45, gap: 8 } }),
    page({ share: { size: 50, gap: 9 }, titleLift: 45 }, { share: { size: 45, gap: 8 } }),
    page({ panel: 27 }, { panel: 16 }),
  ])
  assert.deepEqual(
    { shareSize: tokens.article.shareSize, shareSizeMobile: tokens.article.shareSizeMobile, shareGap: tokens.article.shareGap, titleLift: tokens.article.titleLift },
    { shareSize: '3.125rem', shareSizeMobile: '2.8125rem', shareGap: '0.5625rem', titleLift: '2.8125rem' },
  )
  assert.deepEqual(tokens.panel, { padding: '1.6875rem', paddingMobile: '1rem' })
  for (const v of [...Object.values(tokens.article), ...Object.values(tokens.panel)]) if (typeof v === 'string' && /rem$/.test(v)) assert.match(v, LENGTH)
  // A title in the picture's middle (lift 0) and no buttons or panels add nothing.
  const none = tokensFrom([page({ titleLift: 0 }, {}), page({ titleLift: 0 }, {})]).tokens
  assert.equal(none.article?.titleLift, undefined)
  assert.equal(none.panel, undefined)
})

test('the hero panel\'s gap, text inset, photo shape and full width on phones become heroPanel', () => {
  const page = (d, m) => ({ desktop: probe({ heroPanel: d }), mobile: probe({ heroPanel: m, width: 390 }) })
  // As measured on the old Abler pages: a 4:3 photo the box stretches to, and both full width on phones.
  const d = { gap: 18, inset: [54, 54, null, 54], ratio: 1.33, bleed: false }
  const m = { gap: 16, inset: [32, 24, 49, 24], ratio: 1.33, bleed: true }
  assert.deepEqual(tokensFrom([page(d, m), page(d, m), page(null, null)]).tokens.heroPanel,
    { gap: '1.125rem', gapMobile: '1rem', padding: '3.375rem', paddingMobile: '2rem 1.5rem 3.0625rem', ratio: '4/3', ratioMobile: '4/3', bleedMobile: true })
  // A photo as tall as its text box has no shape of its own; no panel adds nothing.
  assert.equal(heroPanelToken({ gap: 12, inset: [48, 40, 48, 40], ratio: null, bleed: false }, null).ratio, undefined)
  assert.equal(tokensFrom([page(null, null)]).tokens.heroPanel, undefined)
  assert.deepEqual([paddingOf([54, 54, 54, 54]), paddingOf([48, 40, 48, 40]), paddingOf([32, 24, null, 24]), paddingOf([1, 2, 3, 4])], ['3.375rem', '3rem 2.5rem', '2rem 1.5rem', '0.0625rem 0.125rem 0.1875rem 0.25rem'])
  assert.deepEqual([ratioOf(1.33), ratioOf(1.78), ratioOf(0.75), ratioOf(1.42)], ['4/3', '16/9', '3/4', '1.42/1'])
})

test('headings that never break a word by themselves make text.hyphens manual', () => {
  const page = (hyphens) => ({ desktop: probe({ hyphens }), mobile: mobile() })
  assert.equal(tokensFrom([page('manual'), page('manual'), page('auto')]).tokens.text.hyphens, 'manual')
  assert.equal(tokensFrom([page('auto')]).tokens.text, undefined)
})

test('an article\'s share block and title column become article.titleInset, titleTopMobile, shareTop, shareTopMobile and textTop', () => {
  const page = (d, m) => ({ desktop: probe({ articleBox: d }), mobile: probe({ articleBox: m, width: 390 }) })
  const d = { titleInset: 19, titleTop: null, shareTop: 54, textTop: 46 }
  const m = { titleInset: null, titleTop: 17, shareTop: 145, textTop: 37 }
  // One page's title wraps differently: each measure is the most common on its own.
  const { tokens } = tokensFrom([page(d, m), page(d, m), page({ ...d, shareTop: 55 }, { ...m, shareTop: 150 })])
  assert.deepEqual(
    { titleInset: tokens.article.titleInset, titleTopMobile: tokens.article.titleTopMobile, shareTop: tokens.article.shareTop, shareTopMobile: tokens.article.shareTopMobile, textTop: tokens.article.textTop, textTopMobile: tokens.article.textTopMobile },
    { titleInset: '1.1875rem', titleTopMobile: '1.0625rem', shareTop: '3.375rem', shareTopMobile: '9.0625rem', textTop: '2.875rem', textTopMobile: '2.3125rem' },
  )
  // A title flush with its column adds nothing.
  const none = tokensFrom([page({ titleInset: 0, titleTop: null, shareTop: null }, null)]).tokens
  assert.equal(none.article?.titleInset, undefined)
})

test('sections that start with their text, without space above it, make text blocks do the same', () => {
  const page = (gaps) => ({ desktop: probe({ sections: gaps.map((firstGap) => ({ tag: 'section', paddingTop: 0, paddingBottom: 0, firstGap })) }), mobile: mobile() })
  assert.deepEqual(tokensFrom([page([0, 0, 0, null])]).tokens.text, { trimFirst: true })
  assert.equal(tokensFrom([page([0, 32, 32])]).tokens.text, undefined)
  assert.equal(tokensFrom([page([0, 0])]).tokens.text, undefined) // too few to tell
})

test('the title band, the footer and the article choices come from what the pages show', () => {
  const footer = { bg: 'rgb(249, 250, 251)', logoAbove: true, copyrightLine: true, contact: false }
  const pages = [
    { desktop: probe({ band: 72, footer }), mobile: mobile() },
    { desktop: probe({ band: 72, footer, related: false, articleBox: { picRatio: 1.33, titleInset: 18, titleTop: null, shareTop: 54 } }), mobile: mobile() },
  ]
  const { tokens } = tokensFrom(pages)
  assert.equal(tokens.pageTitle, 'band')
  assert.deepEqual(tokens.footer, { tone: 'light', layout: 'above', bottom: 'line', contact: 'hide' })
  assert.deepEqual([tokens.article.layout, tokens.article.image, tokens.article.related], ['aside', 'portrait', 'hide'])
  const dark = tokensFrom([{ desktop: probe({ footer: { bg: 'rgb(20, 33, 61)', logoAbove: false, copyrightLine: false, contact: true } }), mobile: mobile() }]).tokens
  assert.deepEqual(dark.footer, { tone: 'dark', layout: 'side', bottom: 'bar', contact: 'show' })
  assert.equal(dark.pageTitle, undefined)
  assert.equal(dark.article?.layout, undefined)
})
