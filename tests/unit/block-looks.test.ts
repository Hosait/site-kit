import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ArticleItems } from '../../src/blocks/ArticleItems'
import { ChildLinks } from '../../src/blocks/ChildPagesComponent'
import { CardsComponent, HeroComponent, StatsComponent } from '../../src/blocks/components'
import { pageBlocks } from '../../src/blocks/configs'
import { FactsComponent } from '../../src/blocks/FactsComponent'
import { ImageGridComponent } from '../../src/blocks/ImageGridComponent'
import { LogoWallComponent } from '../../src/blocks/MoreComponents'
import { TextImageComponent } from '../../src/blocks/TextImageComponent'
import { t } from '../../src/lib/i18n'
import { LOOKS, resolveLook } from '../../src/lib/looks'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'
import { tokenProblems } from '../../src/lib/theme-tokens'

// A block's look is how it is drawn. "auto" (the default) is the site's choice in theme.json
// `blocks`, else the kit's first look, which is how the block looked before looks existed.

test('an explicit look wins; auto or nothing takes the site default, else the kit default', () => {
  assert.equal(resolveLook('stats', 'boxed', { stats: 'plain' }), 'boxed')
  assert.equal(resolveLook('stats', 'auto', { stats: 'plain' }), 'plain')
  assert.equal(resolveLook('stats', null, {}), 'ruled')
  assert.equal(resolveLook('stats', 'fancy', { stats: 'wrong' }), 'ruled')
})

test('theme.json blocks names a known look per block, nothing else', () => {
  assert.deepEqual(tokenProblems({ blocks: { stats: 'boxed', articleFeed: 'editorial', logoWall: 'tiles', cards: 'logo' } }), [])
  const problems = tokenProblems({ blocks: { stats: 'fancy', hero: 'wordmark' } })
  assert.ok(problems.some((p) => p.startsWith('blocks.stats must be ruled, boxed, plain')), problems.join(' | '))
  assert.ok(problems.some((p) => p.startsWith('blocks.hero is not one of')), problems.join(' | '))
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const field = (slug: string, name: string): any => pageBlocks.find((b) => b.slug === slug)!.fields.find((f) => 'name' in f && f.name === name)

test('each block with looks has a «Utseende» choice that starts at the site default', () => {
  for (const slug of Object.keys(LOOKS)) {
    const f = field(slug, 'look')
    assert.equal(f?.type, 'select', slug)
    assert.equal(f.defaultValue, 'auto', slug)
    assert.deepEqual(f.options.map((o: { value: string }) => o.value), ['auto', ...LOOKS[slug as keyof typeof LOOKS]], slug)
  }
  assert.ok(field('hero', 'variant').options.some((o: { value: string }) => o.value === 'wordmark'))
})

const html = (el: unknown) => renderToStaticMarkup(el as never)
const props = { site: DEFAULT_SITE, locale: DEFAULT_LOCALE }
const items = [1, 2, 3, 4].map((n) => ({ id: String(n), value: `${n}0%`, label: `Tall ${n}` }))

test('stats: ruled by default as before, boxed draws a box per figure, four in a row for four figures', () => {
  const ruled = html(createElement(StatsComponent, { ...props, block: { blockType: 'stats', items } as never }))
  assert.match(ruled, /border-t-2 border-brand/)
  const boxed = html(createElement(StatsComponent, { ...props, block: { blockType: 'stats', look: 'boxed', items } as never }))
  assert.doesNotMatch(boxed, /border-t-2/)
  assert.match(boxed, /lg:grid-cols-4/)
  assert.match(boxed, /class="[^"]*border [^"]*p-6/)
  const plain = html(createElement(StatsComponent, { ...props, block: { blockType: 'stats', look: 'plain', items } as never }))
  assert.doesNotMatch(plain, /border/)
})

const logo = (n: number) => ({ id: String(n), name: `Partner ${n}`, image: { id: n, url: `/media/l${n}.png`, width: 200, height: 80, mimeType: 'image/png', alt: '' } })

test('logo wall: tiles put each logo, whole and grey, on a tile; the row stays as before', () => {
  const row = html(createElement(LogoWallComponent, { ...props, block: { blockType: 'logoWall', logos: [logo(1), logo(2)] } as never }))
  assert.match(row, /flex flex-wrap/)
  const tiles = html(createElement(LogoWallComponent, { ...props, block: { blockType: 'logoWall', look: 'tiles', logos: [logo(1), logo(2)] } as never }))
  assert.match(tiles, /grid /)
  assert.match(tiles, /bg-muted/)
  assert.match(tiles, /grayscale/)
  assert.match(tiles, /alt="Partner 1"/)
})

test('cards: the logo look shows the whole image (contain), the photo look fills the frame as before', () => {
  const block = (look?: string) => ({ blockType: 'cards', ...(look ? { look } : {}), items: [{ id: '1', title: 'DNB', image: logo(1).image }] })
  assert.match(html(createElement(CardsComponent, { ...props, block: block() as never })), /object-fit:cover/)
  const logos = html(createElement(CardsComponent, { ...props, block: block('logo') as never }))
  assert.doesNotMatch(logos, /object-fit:cover/)
  assert.match(logos, /object-contain/)
})

test('image grid: icons are whole pictures, several in a row on phones too; photos keep one cropped shape', () => {
  const block = (look?: string) => ({ blockType: 'imageGrid', columns: '3', ...(look ? { look } : {}), images: [1, 2, 3].map((n) => ({ id: String(n), image: logo(n).image })) })
  const photos = html(createElement(ImageGridComponent, { ...props, block: block() as never }))
  assert.match(photos, /aspect-\[4\/3\]/)
  assert.match(photos, /object-fit:cover/)
  assert.match(photos, /sm:grid-cols-2 lg:grid-cols-3/)
  const icons = html(createElement(ImageGridComponent, { ...props, block: block('icons') as never }))
  assert.doesNotMatch(icons, /object-fit:cover|aspect-\[4\/3\]/)
  assert.match(icons, /class="grid gap-4 md:gap-6 grid-cols-3"/)
})

test('a picture in a grid can link somewhere, named by its alt text or else by the link text', () => {
  const pic = (n: number, alt: string, link?: object) => ({ id: String(n), image: { ...logo(n).image, alt }, ...(link ? { link } : {}) })
  const images = [
    pic(1, 'No poverty', { type: 'custom', url: 'https://www.un.org/sustainabledevelopment/poverty/', newTab: true }),
    pic(2, '', { type: 'custom', url: 'https://www.un.org/sustainabledevelopment/hunger/', label: 'Zero hunger' }),
    pic(3, 'Gender equality'),
  ]
  const out = html(createElement(ImageGridComponent, { ...props, block: { blockType: 'imageGrid', look: 'icons', columns: '3', images } as never }))
  assert.match(out, /<a href="https:\/\/www.un.org\/sustainabledevelopment\/poverty\/"[^>]*target="_blank"[^>]*><img[^>]*alt="No poverty"/)
  assert.match(out, /<a href="https:\/\/www.un.org\/sustainabledevelopment\/hunger\/"[^>]*>(?:(?!<\/a>).)*<span class="sr-only">Zero hunger<\/span><\/a>/)
  assert.equal(out.match(/<a /g)?.length, 2)
})

test('hero wordmark: the heading as a big wordmark, the first one an h1, any image under it', () => {
  const h = html(createElement(HeroComponent, { ...props, isFirst: true, block: { blockType: 'hero', variant: 'wordmark', heading: 'Abler Nordic', media: logo(1).image } as never }))
  assert.match(h, /<h1 class="[^"]*t-wordmark[^"]*">Abler Nordic<\/h1>/)
  assert.ok(h.indexOf('</h1>') < h.indexOf('<img'))
})

const article = (n: number) => ({ id: n, title: `Sak ${n}`, lead: `Ingress ${n}`, slug: `sak-${n}`, site: 'main', publishedAt: '2026-09-30T00:00:00.000Z', heroImage: logo(n).image })

test('article feed: cards as before, a list without images, editorial in two staggered columns with «Les mer»', () => {
  const docs = [article(1), article(2)] as never
  const cards = html(createElement(ArticleItems, { ...props, docs, look: 'cards' }))
  assert.match(cards, /lg:grid-cols-3/)
  const list = html(createElement(ArticleItems, { ...props, docs, look: 'list' }))
  assert.doesNotMatch(list, /<img/)
  assert.match(list, /divide-y/)
  const editorial = html(createElement(ArticleItems, { ...props, docs, look: 'editorial' }))
  assert.match(editorial, /md:grid-cols-2/)
  assert.match(editorial, /md:mt-24/) // the second column starts lower
  assert.ok(editorial.includes(t(DEFAULT_LOCALE).readMore))
})

test('article feed featured: the first article large on a tinted panel, the rest listed beside it', () => {
  const docs = [article(1), article(2), article(3)] as never
  const featured = html(createElement(ArticleItems, { ...props, docs, look: 'featured' }))
  assert.match(featured, /md:grid-cols-2/)
  assert.match(featured, /bg-tint/)
  assert.ok(featured.indexOf('Sak 1') < featured.indexOf('<ul'))
  assert.equal((featured.match(/<li /g) ?? []).length, 2)
})

test('stats: an optional note and buttons under the figures', () => {
  const items = [{ value: '13', label: 'board seats held*' }]
  const block = { blockType: 'stats', items, note: '*Not including MIV board seats', links: [{ link: { type: 'custom', url: '/en/fact-sheet', label: 'Download Fact Sheet' } }] }
  const h = html(createElement(StatsComponent, { ...props, block: block as never }))
  assert.ok(h.indexOf('</dl>') < h.indexOf('*Not including MIV board seats'))
  assert.match(h, /href="\/en\/fact-sheet"/)
})

test('article feed row: four in a row with picture, date, title and «Les mer»', () => {
  const docs = [article(1), article(2), article(3), article(4)] as never
  const row = html(createElement(ArticleItems, { ...props, docs, look: 'row' }))
  assert.match(row, /lg:grid-cols-4/)
  assert.equal((row.match(/<img/g) ?? []).length, 4)
  assert.ok(row.includes(t(DEFAULT_LOCALE).readMore))
})

test('article feed table: a date and headline table, the header left out when it continues another table', () => {
  const docs = [article(1), article(2)] as never
  const table = html(createElement(ArticleItems, { ...props, docs, look: 'table' }))
  assert.match(table, /<table/)
  assert.doesNotMatch(table, /<img/)
  assert.ok(table.includes(`>${t(DEFAULT_LOCALE).headline}</th>`))
  assert.equal((table.match(/<tr /g) ?? []).length, 3)
  assert.match(table, /min-h-11/) // tap targets on phones
  const rest = html(createElement(ArticleItems, { ...props, docs, look: 'table', head: false }))
  assert.doesNotMatch(rest, /<thead/)
})

test('article feed gallery: three in a row, each picture whole at its own shape, title and «Les mer», no date', () => {
  const docs = [article(1), article(2), article(3)] as never
  const gallery = html(createElement(ArticleItems, { ...props, docs, look: 'gallery' }))
  assert.match(gallery, /lg:grid-cols-3/)
  assert.equal((gallery.match(/<img/g) ?? []).length, 3)
  assert.doesNotMatch(gallery, /aspect-\[/) // never cropped to a fixed shape
  assert.doesNotMatch(gallery, /2026/) // no date
  assert.ok(gallery.includes(t(DEFAULT_LOCALE).readMore))
})

test('article feeds show the list picture («Bilde i oversikter») when the article has one, else the main picture', () => {
  const withCard = { ...article(1), cardImage: logo(9).image }
  for (const look of ['cards', 'gallery', 'featured', 'row', 'editorial'] as const) {
    const h = html(createElement(ArticleItems, { ...props, docs: [withCard, article(2)] as never, look }))
    assert.match(h, /\/media\/l9\.png/, look)
    assert.doesNotMatch(h, /\/media\/l1\.png/, look)
    assert.match(h, /\/media\/l2\.png/, look)
  }
})

test('text and image: the panel layout puts the text in a tinted box beside the image', () => {
  const block = { blockType: 'textImage', heading: 'Rapport', image: logo(1).image, imagePosition: 'right', layout: 'panel' } as never
  const panel = html(createElement(TextImageComponent, { ...props, block }))
  assert.match(panel, /bg-muted[^"]*p-\[var\(--panel-pad-mobile,2rem\)\][\s\S]*Rapport/)
  const split = html(createElement(TextImageComponent, { ...props, block: { ...(block as object), layout: 'split' } as never }))
  assert.doesNotMatch(split, /bg-muted/)
})

test('text and image: links under the picture (which links there too, out of the tab order), the picture below the text on phones', () => {
  const links = [{ link: { type: 'custom', url: 'https://example.com/report.pdf', label: 'Last ned rapporten', appearance: 'plain' } }]
  const block = { blockType: 'textImage', heading: 'Rapport', image: logo(1).image, imagePosition: 'right', layout: 'panel', links } as never
  const inText = html(createElement(TextImageComponent, { ...props, block }))
  assert.equal((inText.match(/report\.pdf/g) ?? []).length, 1) // under the text, as before
  assert.match(inText, /items-start/) // the panel's picture is level with the box's top
  assert.match(inText, /\[&amp;_\.prose-site&gt;:first-child\]:mt-0|\[&_\.prose-site>:first-child\]:mt-0/)
  const under = html(createElement(TextImageComponent, { ...props, block: { ...(block as object), linksPlacement: 'image', imageOnMobile: 'below' } as never }))
  assert.match(under, /<a href="https:\/\/example\.com\/report\.pdf"[^>]*tabindex="-1"[^>]*aria-hidden="true"[^>]*>[\s\S]*?<img/)
  assert.match(under, /<p class="[^"]*justify-center[^"]*"><a href="https:\/\/example\.com\/report\.pdf"[^>]*>Last ned rapporten<\/a><\/p>/)
  assert.match(under, /class="order-2 md:order-2"[\s\S]*class="order-1 md:order-1/) // picture below on phones, right from 48rem
})

test('facts: a grey box as before; «row» puts label over value side by side under a line, without the box', () => {
  const facts = [{ id: 'a', label: 'Client', value: 'Acme' }, { id: 'b', label: 'Year', value: '2025' }]
  const box = html(createElement(FactsComponent, { ...props, block: { blockType: 'facts', items: facts } as never }))
  assert.match(box, /rounded-2xl bg-muted/)
  const row = html(createElement(FactsComponent, { ...props, block: { blockType: 'facts', look: 'row', items: facts } as never }))
  assert.doesNotMatch(row, /rounded-2xl/)
  assert.match(row, /<dl class="[^"]*border-t[^"]*md:auto-cols-fr/)
  assert.match(row, /<dt class="[^"]*uppercase[^"]*">Client<\/dt><dd[^>]*>Acme<\/dd>/)
})

test('hero «aside»: the picture on the left and the text beside it, in the article layout\'s columns', () => {
  const media = { id: 1, url: '/m.jpg', width: 900, height: 1200, alt: 'Veronica' }
  const out = html(createElement(HeroComponent, { ...props, isFirst: true, block: { blockType: 'hero', variant: 'aside', heading: 'Case', text: 'Lead', media } as never }))
  assert.match(out, /md:grid-cols-\[7fr_9fr\]/)
  assert.match(out, /<img[^>]*>.*<h1 class="t-h3 t-title[^"]*">Case<\/h1>/s)
  assert.doesNotMatch(out, /bg-tint/)
})

test('subpages «list»: the pages as links between lines, without pictures or headings, each a 44 px target', () => {
  const page = (id: number, title: string) => ({ id, title, path: `/partners/${id}`, summary: 'Not shown in the list.', image: null, children: [] })
  const html = renderToStaticMarkup(createElement(ChildLinks, { pages: [page(1, 'Our Investments'), page(2, 'Our Investors')], locale: DEFAULT_LOCALE }))
  assert.doesNotMatch(html, /<h[1-6]|<img|Not shown/)
  assert.equal(html.match(/<a [^>]*class="[^"]*min-h-11/g)?.length, 2)
  assert.match(html, /href="\/[a-z]+\/partners\/1"[^>]*>Our Investments<\/a>/)
  assert.deepEqual([...LOOKS.childPages], ['cards', 'list'])
})
