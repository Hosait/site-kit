import assert from 'node:assert/strict'
import { test } from 'node:test'

import { load } from '../src/html.js'
import { classify, lookFor, richHtml, sectionsOf, txt, videoUrlOf } from '../src/map-rules.js'

const ctx = (over = {}) => {
  const media = []
  return {
    media: (src, alt) => { media.push({ src, alt }); return `m${media.length}` },
    link: (href, label) => ({ type: 'custom', url: href, label }),
    person: (p) => `p-${p.name.split(' ')[0].toLowerCase()}`,
    document: (d) => `d-${d.title.split(' ')[0].toLowerCase()}`,
    has: () => false,
    isArticle: () => false,
    oldOrigin: 'https://old.example',
    first: false,
    mediaCalls: media,
    ...over,
  }
}
/** Classifies the only section of a fragment. */
// A sibling paragraph keeps main from being a single wrapper that sectionsOf would step into.
const one = (html, c = ctx()) => { const { $, sections } = sectionsOf(`<main>${html}<p>Next section.</p></main>`); return classify($, sections[0], c) }

test('text is read with a space between elements', () => {
  const { $ } = sectionsOf('<main><div><span>2011</span><h3>Founded</h3><p>In Bergen.</p></div></main>')
  assert.equal(txt($, $('div')), '2011 Founded In Bergen.')
})

test('a flat page of headings and paragraphs is split at each h2', () => {
  const { sections } = sectionsOf('<main><h2>A</h2><p>a</p><p>a2</p><h2>B</h2><p>b</p></main>')
  assert.equal(sections.length, 2)
})

test('the top of the page with its h1 is a hero: eyebrow, heading, lead, image, buttons', () => {
  const r = one('<section><p class="eyebrow">Advisory</p><h1>We help</h1><p>A longer lead text.</p><img src="/hero.jpg" alt="Hero"><a class="btn" href="/contact">Contact</a></section>', ctx({ first: true }))
  assert.deepEqual(r.block, { blockType: 'hero', variant: 'split', heading: 'We help', eyebrow: 'Advisory', text: 'A longer lead text.', media: { $media: 'm1' }, links: [{ link: { type: 'custom', url: '/contact', label: 'Contact' } }] })
})

test('a linked label above the h1 is the eyebrow and keeps its link; back links and buttons are not taken', () => {
  const html = '<section><a class="inline-block" href="/case-studies/">Case Studies</a><h1>Building skills</h1><p>Lead.</p><img src="/a.jpg"></section>'
  const r = one(html, ctx({ first: true, has: () => true }))
  assert.equal(r.block.eyebrow, 'Case Studies')
  assert.deepEqual(r.block.eyebrowLink, { type: 'custom', url: '/case-studies/' })
  // A kit without the field gets the text alone.
  assert.equal(one(html, ctx({ first: true })).block.eyebrowLink, undefined)
  const back = one('<section><a href="/videos/">← All videos</a><a class="btn" href="/x">Go</a><h1>Story</h1><p>Lead.</p><img src="/a.jpg"></section>', ctx({ first: true, has: () => true }))
  assert.equal(back.block.eyebrow, undefined)
  assert.equal(back.block.eyebrowLink, undefined)
})

test('repeated items with headings are cards', () => {
  const r = one('<section><h2>Services</h2><ul><li><img src="/a.jpg"><h3>Advice</h3><p>Plans.</p><a href="/advice">Read</a></li><li><h3>Projects</h3><p>Delivery.</p></li><li><h3>Support</h3><p>Help.</p></li></ul></section>')
  assert.equal(r.block.blockType, 'cards')
  assert.equal(r.block.heading, 'Services')
  assert.equal(r.block.columns, '3')
  assert.deepEqual(r.block.items[0], { title: 'Advice', text: 'Plans.', image: { $media: 'm1' }, link: { type: 'custom', url: '/advice', label: 'Read' } })
})

test('figures with labels are stats, dated steps a timeline', () => {
  const stats = one('<div><div class="s"><strong>15</strong> years</div><div class="s"><strong>120+</strong> projects</div></div>')
  assert.deepEqual(stats.block.items, [{ value: '15', label: 'years' }, { value: '120+', label: 'projects' }])
  const tl = one('<ol><li><span>2011</span><h3>Founded</h3><p>In Bergen.</p></li><li><span>2018</span><h3>Oslo</h3><p>New office.</p></li></ol>')
  assert.equal(tl.block.blockType, 'timeline')
  assert.deepEqual(tl.block.items[0], { year: '2011', title: 'Founded', text: 'In Bergen.' })
})

test('details are an accordion, a blockquote a quote with author and role', () => {
  const acc = one('<div><details><summary>Price?</summary><p>Fixed.</p></details><details><summary>Time?</summary><p>4 weeks.</p></details></div>')
  assert.deepEqual(acc.block.items[0], { title: 'Price?', content: { $html: '<p>Fixed.</p>' } })
  const { $ } = sectionsOf('<main><p><b>bold</b> <i>text</i></p></main>')
  assert.equal(richHtml($, $('p').toArray(), {}), '<p><b>bold</b> <i>text</i></p>') // the space between inline tags stays
  const q = one('<figure><blockquote><p>They delivered on time.</p></blockquote><figcaption><strong>Kari Nordmann</strong><span>CEO</span></figcaption></figure>')
  assert.deepEqual(q.block, { blockType: 'quote', quote: 'They delivered on time.', author: 'Kari Nordmann', role: 'CEO' })
})

test('people with photo and contact links become people refs', () => {
  const r = one('<div><div class="p"><img src="/kari.jpg"><h3>Kari Nordmann</h3><p>CEO</p><a href="tel:+4712345678">12 34 56 78</a></div><div class="p"><img src="/ola.jpg"><h3>Ola Nordmann</h3><p>CTO</p><a href="mailto:ola@x.no">ola@x.no</a></div></div>')
  assert.deepEqual(r.block.people, [{ $person: 'p-kari' }, { $person: 'p-ola' }])
})

test('a list of documents, images only, and an article list', () => {
  const docs = one('<ul><li><a href="/a.pdf">Annual report</a></li><li><a href="/b.pdf">Price list</a></li></ul>')
  assert.deepEqual(docs.block.documents, [{ $document: 'd-annual' }, { $document: 'd-price' }])
  const grid = one('<div><figure class="g"><img src="/a.jpg"><figcaption>Fjord</figcaption></figure><figure class="g"><img src="/b.jpg"></figure></div>')
  assert.equal(grid.block.blockType, 'imageGrid')
  assert.equal(grid.block.images[0].caption, 'Fjord')
  const feed = one('<div><article class="a"><a href="/news/x">X</a></article><article class="a"><a href="/news/y">Y</a></article></div>', ctx({ isArticle: (h) => h.startsWith('/news/') }))
  assert.deepEqual(feed.block, { blockType: 'articleFeed', kind: 'all', limit: 2 })
})

test('a grid whose pictures are all square keeps that shape, in a kit with the square look', () => {
  const square = ctx({ has: (slug, fields = []) => slug === 'imageGrid' && fields.every((f) => ['look', 'look=square'].includes(f)) })
  // Sizes from the attributes, or from an image CDN's w and h (a lazy picture's data-src).
  const attrs = '<div><figure class="g"><img src="/a.jpg" width="900" height="900"></figure><figure class="g"><img src="/b.jpg" width="600" height="600"></figure></div>'
  assert.equal(one(attrs, square).block.look, 'square')
  const cdn = '<div><div class="g"><img data-src="https://cdn.example/a.png?rect=0,175,1400,1400&w=900&h=900"></div><div class="g"><img data-src="https://cdn.example/b.png?w=900&h=900"></div><div class="g"><img data-src="https://cdn.example/c.png?w=900&h=900"></div></div>'
  assert.equal(one(cdn, square).block.look, 'square')
  // One picture of another shape, a picture without a size, or a kit without the look: no look.
  assert.equal(one(attrs.replace('height="600"', 'height="400"'), square).block.look, undefined)
  assert.equal(one(attrs.replace(' width="600" height="600"', ''), square).block.look, undefined)
  assert.equal(one(attrs, ctx({ has: (slug, fields = []) => slug === 'imageGrid' && fields.every((f) => f === 'look') })).block.look, undefined)
})

test('a picture in a grid keeps the link around it, in a kit whose grid pictures take one', () => {
  const html = '<div><div class="g"><a href="https://www.un.org/sdg/1/" target="_blank"><img src="/1.png" alt="No poverty"></a></div><div class="g"><a href="/goals/2"><img src="/2.png"></a></div><div class="g"><img src="/3.png" alt="Three"></div></div>'
  const linking = ctx({ has: (slug, fields = []) => slug === 'imageGrid' && fields.every((f) => f === 'images.link') })
  const grid = one(html, linking)
  assert.equal(grid.block.blockType, 'imageGrid')
  assert.deepEqual(grid.block.images.map((im) => im.link), [{ type: 'custom', url: 'https://www.un.org/sdg/1/', label: 'No poverty', newTab: true }, { type: 'custom', url: '/goals/2', label: '' }, undefined])
  // Pictures in the text of a section, not in items of their own.
  const loose = one('<p><a href="https://a.example/"><img src="/a.png" alt="A"></a> <img src="/b.png" alt="B"></p>', linking)
  assert.deepEqual(loose.block.images.map((im) => im.link?.url), ['https://a.example/', undefined])
  // An older kit's grid takes no link: the pictures stay as they were.
  assert.ok(one(html).block.images.every((im) => !im.link))
})

test('text with one image, a video, a map, and what becomes a gap', () => {
  const ti = one('<div><img src="/office.jpg" alt="Office"><h2>Who we are</h2><p>A small team in Bergen that builds websites for others.</p></div>')
  assert.equal(ti.block.blockType, 'textImage')
  assert.equal(ti.block.imagePosition, 'left')
  assert.equal(ti.block.imageOnMobile, undefined) // the picture first, on phones too
  // The text first in the page: the picture on the right, and below the text on phones.
  const right = one('<div><h2>Report</h2><p>Our yearly report on what the investments achieved.</p><img src="/cover.jpg" alt="Cover"></div>')
  assert.deepEqual([right.block.imagePosition, right.block.imageOnMobile], ['right', 'below'])
  assert.equal(one('<div><iframe src="https://www.youtube.com/embed/x"></iframe></div>').block.blockType, 'video')
  assert.equal(one('<div><iframe src="https://www.google.com/maps/embed?pb=1"></iframe></div>').block.provider, 'google-maps')
  assert.equal(one('<div><form><input name="q"></form></div>').block, null)
  assert.equal(one('<div><iframe src="https://booking.example/widget"></iframe></div>').block, null)
})

test('a table and side-by-side quotes use the kit blocks only when they have the expected fields', () => {
  const html = '<div><table><tr><th>A</th></tr><tr><td>1</td></tr></table></div>'
  assert.equal(one(html).block.blockType, 'content')
  const t = one('<div><h2>Prices</h2><table><tr><th>Item</th><th>Price</th></tr><tr><td>A</td><td>10</td></tr></table></div>', ctx({ has: (slug) => slug === 'table' }))
  assert.deepEqual(t.block, { blockType: 'table', caption: 'Prices', header: [{ text: 'Item' }, { text: 'Price' }], rows: [{ cells: [{ text: 'A' }, { text: '10' }] }] })
  const q = one('<div><figure class="t"><blockquote>Great work, on time and on budget.</blockquote><figcaption><b>Kari</b><span>CEO</span></figcaption></figure><figure class="t"><blockquote>Fast.</blockquote><figcaption><b>Ola</b></figcaption></figure></div>', ctx({ has: (slug) => slug === 'testimonials' }))
  assert.deepEqual(q.block, { blockType: 'testimonials', items: [{ quote: 'Great work, on time and on budget.', author: 'Kari', role: 'CEO' }, { quote: 'Fast.', author: 'Ola' }] })
})

test('plain text is a content block; rich html keeps content tags only and makes links and images usable', () => {
  const r = one('<div><h2>About</h2><p onclick="x()" class="c">We <a href="https://old.example/team?x=1" target="_blank">work</a> <img src="/i.jpg" alt="i"></p><script>bad()</script></div>')
  assert.equal(r.block.blockType, 'content')
  assert.equal(r.confidence, 0.8)
  assert.equal(r.block.richText.$html, '<h2>About</h2><p>We <a href="/team?x=1">work</a> <img src="https://old.example/i.jpg" alt="i"></p>')
  const { $ } = sectionsOf('<main><p>x</p></main>')
  assert.equal(richHtml($, $('p').toArray(), {}), '<p>x</p>')
})

// Block looks: the map keeps the old site's look where the kit has one (src/lib/looks.ts).
const looks = (over = {}) => ctx({ has: (slug, fields = []) => fields.every((f) => f === 'look'), ...over })

test('looks from the measured items: framed figures are boxed, two columns of articles editorial', () => {
  assert.equal(lookFor('stats', { border: 'box' }), 'boxed')
  assert.equal(lookFor('stats', { border: 'none', filled: true }), 'boxed')
  assert.equal(lookFor('stats', { border: 'top' }), 'ruled')
  assert.equal(lookFor('stats', { border: 'none' }), 'plain')
  assert.equal(lookFor('stats', null), null) // not measured: the site default
  assert.equal(lookFor('articleFeed', { columns: 2 }), 'editorial')
  assert.equal(lookFor('articleFeed', { columns: 3 }, { noImages: true }), 'list')
  assert.equal(lookFor('articleFeed', { columns: 3 }), null)
  assert.equal(lookFor('logoWall', { grey: true }), 'tiles')
  assert.equal(lookFor('cards', null, { logos: true }), 'logo')
  assert.equal(lookFor('hero', { border: 'box' }), null)
})

test('figures in boxes keep their boxes; an older kit without looks gets none', () => {
  const html = '<div><div class="s"><strong>15</strong> years</div><div class="s"><strong>120+</strong> projects</div></div>'
  assert.equal(one(html, looks({ items: { border: 'box', columns: 2 } })).block.look, 'boxed')
  assert.equal(one(html, ctx({ items: { border: 'box', columns: 2 } })).block.look, undefined)
})

test('cards whose images are logos show them whole, never cropped', () => {
  const card = (src, alt) => `<li><img src="${src}" alt="${alt}"><h3>${alt}</h3><p>Partner.</p></li>`
  const logos = one(`<section><ul>${card('/img/dnb-logo.png', 'DNB')}${card('/img/norfund.svg', 'Norfund')}</ul></section>`, looks())
  assert.equal(logos.block.blockType, 'cards')
  assert.equal(logos.block.look, 'logo')
  assert.match(logos.why, /logos, shown whole/)
  const photos = one(`<section><ul>${card('/img/team.jpg', 'Team')}${card('/img/office.jpg', 'Office')}</ul></section>`, looks())
  assert.equal(photos.block.look, undefined)
})

test('a picture before the title is the hero beside it, and label and value pairs at the top follow as a row of facts', () => {
  const top = '<section><img src="/v.jpg" alt="Veronica"><div><h1>Case</h1><p>A lead.</p></div><dl><div><dt>Client</dt><dd>Acme</dd></div><div><dt>Year</dt><dd>2025</dd></div></dl></section>'
  const kit = ctx({ first: true, has: (slug, fields = []) => ['facts', 'stats'].includes(slug) || fields.length === 0 })
  const r = one(top, kit)
  assert.equal(r.block.variant, 'aside')
  assert.deepEqual(r.after, [{ blockType: 'facts', items: [{ label: 'Client', value: 'Acme' }, { label: 'Year', value: '2025' }], look: 'row' }])
  // The picture after the title stays beside it on the right; a kit without the facts block keeps them out.
  assert.equal(one('<section><h1>Case</h1><p>A lead.</p><img src="/v.jpg" alt=""></section>', kit).block.variant, 'split')
  const old = one(top, ctx({ first: true }))
  assert.equal(old.block.variant, 'split')
  assert.equal(old.after, undefined)
})

test('a very large h1 with no photo is a wordmark hero, its heading from the page', () => {
  const html = '<section><h1>Abler Nordic</h1><p>Vision: financial inclusion.</p></section>'
  const big = one(html, looks({ first: true, displayPx: 160 }))
  assert.equal(big.block.variant, 'wordmark')
  assert.equal(big.block.heading, 'Abler Nordic')
  assert.equal(one(html, looks({ first: true, displayPx: 48 })).block.variant, 'text')
  assert.equal(one(html, ctx({ first: true, displayPx: 160 })).block.variant, 'text') // an older kit
})

// Sections side by side (as on www.ablernordic.com/impact): a page whose sections sit in a wrapper,
// a video shown as its YouTube picture, columns that hold different things, and cards with an intro.
test('a wrapper of sections beside a top band gives its sections', () => {
  const { sections } = sectionsOf('<main><section class="band"><h1>Our impact</h1></section><div><div class="stack"><section><h2>A</h2><p>a</p></section><section><h2>B</h2><p>b</p></section><section><h2>C</h2><p>c</p></section></div></div></main>')
  assert.equal(sections.length, 4)
})

test('a YouTube picture is a video that loads on click, with the text under it and its tags', () => {
  const r = one('<div><div class="relative"><img src="https://i.ytimg.com/vi/Yh3SOX2evB4/hqdefault.jpg" alt=""><button></button></div><h3>Mercy’s story</h3><a href="/videos/tag/kenya/">Kenya</a><a href="/videos/tag/women/">women</a></div>', ctx({ has: (slug) => slug === 'video' }))
  assert.deepEqual(r.block, { blockType: 'video', url: 'https://www.youtube.com/watch?v=Yh3SOX2evB4', poster: { $media: 'm1' }, richText: { $html: '<h3>Mercy’s story</h3>' }, tags: 'Kenya, women' })
  // A heading above the picture is the block's heading.
  const above = one('<div><h2>Watch</h2><img src="https://img.youtube.com/vi/Yh3SOX2evB4/0.jpg"></div>', ctx({ has: () => true }))
  assert.equal(above.block.heading, 'Watch')
  assert.equal(above.block.richText, undefined)
})

test('different things side by side are columns, each with its own block; text beside one picture stays text and image', () => {
  const c = ctx({ has: (slug) => ['columns', 'video'].includes(slug) })
  const pics = '<div class="grid"><div><img data-src="/a.jpg"></div><div><img data-src="/b.jpg"></div><div><img data-src="/c.jpg"></div><div><img data-src="/d.jpg"></div></div>'
  const r = one(`<section><div class="row"><div class="col">${pics}</div><div class="col"><h2>From investment to everyday life</h2><p>This report looks at what happens beyond the investment.</p><p>More text.</p></div></div></section>`, c)
  assert.equal(r.block.blockType, 'columns')
  assert.equal(r.block.layout, '1-1')
  assert.deepEqual(r.block.columns.map((col) => col.blocks[0].blockType), ['imageGrid', 'content'])
  assert.equal(r.block.columns[0].blocks[0].columns, '2') // four pictures in a column: two rows of two
  assert.deepEqual(c.mediaCalls.map((m) => m.src), ['/a.jpg', '/b.jpg', '/c.jpg', '/d.jpg']) // lazy images by data-src
  const video = one('<section><div class="row"><div class="col"><img src="https://i.ytimg.com/vi/Yh3SOX2evB4/hqdefault.jpg"><h3>Mercy</h3></div><div class="col"><h2>Watch</h2><p>Out in the field.</p></div></div></section>', c)
  assert.deepEqual(video.block.columns.map((col) => col.blocks[0].blockType), ['video', 'content'])
  const report = one('<section><div class="row"><div class="col"><h2>Report</h2><p>Our yearly report on what the investments achieved.</p></div><div class="col"><p><img src="/cover.jpg"></p></div></div></section>', c)
  assert.equal(report.block.blockType, 'textImage')
  assert.doesNotMatch(report.block.richText.$html, /<p><\/p>/)
  // Without a columns block in the kit, nothing changes.
  assert.notEqual(one(`<section><div class="row"><div class="col">${pics}</div><div class="col"><h2>T</h2><p>Text.</p></div></div></section>`).block.blockType, 'columns')
})

test('cards take the text outside them as their intro; pictures without a height are not logos; a broken link breaks nothing', () => {
  const r = one('<section><h2>Stories</h2><p>Behind every outcome is a person.</p><ul><li><h3>Ruth</h3></li><li><h3>Jahira</h3></li></ul></section>', ctx({ has: (slug) => slug === 'cards' }))
  assert.equal(r.block.blockType, 'cards')
  assert.equal(r.block.intro, 'Behind every outcome is a person.')
  const grid = one('<div><div class="g"><img src="/a.jpg"></div><div class="g"><img src="/b.jpg"></div><div class="g"><img src="/c.jpg"></div><div class="g"><img src="/d.jpg"></div></div>', ctx({ has: (slug) => slug === 'logoWall' }))
  assert.equal(grid.block.blockType, 'imageGrid')
  assert.equal(lookFor('imageGrid', { small: true }), 'icons')
  assert.doesNotThrow(() => one('<ul><li><a href="http://">A</a></li><li><a href="http://">B</a></li></ul>'))
  const lazy = sectionsOf('<main><p>A <img data-src="/lazy.jpg" alt="l"></p><p>b</p></main>')
  assert.match(richHtml(lazy.$, lazy.sections[0].els, { oldOrigin: 'https://old.example' }), /src="https:\/\/old.example\/lazy.jpg"/)
})

test('a list of pictures with a title each makes cards, and the first card\'s title is not the section\'s heading', () => {
  const card = (n) => `<div class="c"><a aria-label="Story ${n}" href="/stories/s${n}/"><img src="/s${n}.jpg" alt=""></a><div><h3><span>Story ${n} about a farmer</span></h3></div></div>`
  const r = one(`<section><div class="grid">${[1, 2, 3].map(card).join('')}</div></section>`)
  assert.equal(r.block.blockType, 'cards')
  assert.equal(r.block.heading, undefined)
  assert.deepEqual(r.block.items.map((i) => i.title), ['Story 1 about a farmer', 'Story 2 about a farmer', 'Story 3 about a farmer'])
  assert.equal(r.block.items[0].link.url, '/stories/s1/')
  const titled = one(`<section><h2>Our clients</h2><div class="grid">${[1, 2].map(card).join('')}</div></section>`)
  assert.equal(titled.block.heading, 'Our clients')
})

test('lists under headings of their own in one section are a block each; known names are people', () => {
  const card = (name, role) => `<div class="card"><h3>${name}</h3><p>${role}</p><button aria-label="More"></button></div>`
  const html = `<section><div class="wrap"><div class="prose"><h3>The Board</h3></div><div class="cols">${card('Anders Misund', 'Chair')}${card('Oliver Siem', 'Member')}</div>`
    + `<div class="prose"><h3>Management</h3></div><div class="cols">${card('Ole Sandsbraaten', 'CFO')}${card('Marlene Hormes', 'CEO')}</div><div class="prose"><h3>Steering Committee</h3></div></div></section>`
  const known = new Set(['anders misund', 'oliver siem', 'ole sandsbraaten', 'marlene hormes'])
  const r = one(html, ctx({ has: () => true, knownPerson: (n) => known.has(n.toLowerCase()) }))
  assert.deepEqual([r.block, ...r.after].map((b) => [b.blockType, b.heading ?? null, b.people?.map((p) => p.$person) ?? null]), [
    ['people', 'The Board', ['p-anders', 'p-oliver']],
    ['people', 'Management', ['p-ole', 'p-marlene']],
    ['content', null, null],
  ])
  assert.match(r.why, /people the CMS lists/)
  // Without the CMS, three cards or more of a name and a role are people, to check.
  const three = `<div class="cols">${card('Kari Nordmann', 'Daglig leder')}${card('Ola Nordmann', 'Rådgiver')}${card('Per de Vries', 'Rådgiver')}</div>`
  const guess = one(`<section><h2>Ansatte</h2>${three}</section>`, ctx({ has: () => true }))
  assert.deepEqual([guess.block.blockType, guess.confidence], ['people', 0.6])
})

test('a video in the text stays a video: iframes and lite players become <figure data-video>', () => {
  const html = '<div><p>Intro.</p>' +
    '<iframe src="https://www.youtube-nocookie.com/embed/0wuVcrDBSSw?rel=0"></iframe>' +
    '<article class="yt-lite 0wuVcrDBSSw" style="background-image:url(https://i.ytimg.com/vi_webp/Yh3SOX2evB4/maxresdefault.webp)"><button class="lty-playbtn"></button></article>' +
    '<lite-youtube videoid="ql4TraSqllA"></lite-youtube>' +
    '<iframe src="https://player.vimeo.com/video/76979871"></iframe>' +
    // A broken embed (no video id) and another page in a frame are left out, as before.
    '<article class="yt-lite watch" style="background-image:url(https://i.ytimg.com/vi_webp/watch/maxresdefault.webp)"><button></button></article>' +
    '<iframe src="https://example.com/form"></iframe></div>'
  const $ = load(html)
  assert.equal(richHtml($, $('div').toArray(), {}),
    '<p>Intro.</p><figure data-video="https://www.youtube.com/watch?v=0wuVcrDBSSw"></figure>' +
    '<figure data-video="https://www.youtube.com/watch?v=Yh3SOX2evB4"></figure>' +
    '<figure data-video="https://www.youtube.com/watch?v=ql4TraSqllA"></figure>' +
    '<figure data-video="https://vimeo.com/76979871"></figure>')
  assert.equal(videoUrlOf(load('<div data-youtube-id="rU4-KZd7SC4"></div>')('div')), 'https://www.youtube.com/watch?v=rU4-KZd7SC4')
})
