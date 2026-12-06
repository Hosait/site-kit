import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { kitBlocks, makeRef, map, samePicture, sectionSettings } from '../src/map.js'

const OLD = 'https://www.old.example'
const BLOCKS = { definitions: { HeroBlock: { properties: { blockType: { const: 'hero' }, section: {} } }, ContentBlock: { properties: { blockType: { const: 'content' }, background: {}, section: {} } } } }
const PLAN = { definitions: { text: { propertyNames: { enum: ['no', 'en'] } } }, properties: { articles: { items: { properties: { kind: { enum: ['news', 'blog'] } } } } } }

const page = (p, { lang, title, main, alternates = [], nav = [], footer, article, published, description }) => ({
  url: OLD + p, path: p, lang, title, h1: undefined, description, mainHtml: `<main>${main}</main>`, images: [], links: [], template: p.split('/')[1] || 'home',
  nav, footer: footer ?? { text: '', links: [] }, alternates: alternates.map((a) => ({ lang: a[0], href: OLD + a[1] })), ...(article ? { article } : {}), ...(published ? { published } : {}),
})
const NAV_NO = [{ label: 'Tjenester', href: OLD + '/tjenester' }, { label: 'Partner', href: 'https://partner.example' }]
const NAV_EN = [{ label: 'Services', href: OLD + '/en/services' }]
const FOOTER = { text: 'Acme AS | Bergen', links: [{ label: '55 12 34 56', href: 'tel:+4755123456' }, { label: 'post@acme.no', href: 'mailto:post@acme.no' }, { label: 'Personvern', href: OLD + '/personvern' }] }

function folder() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'map-'))
  const pages = [
    page('/', { lang: 'no', title: 'Forside | Acme', main: '<section><h1>Velkommen</h1><p>Vi bygger.</p></section><section><h2>Om</h2><p>Tekst.</p></section>', nav: NAV_NO, footer: FOOTER, alternates: [['en', '/en']] }),
    page('/en', { lang: 'en', title: 'Home | Acme', main: '<section><h1>Welcome</h1><p>We build.</p></section><section><h2>About</h2><p>Text.</p></section>', nav: NAV_EN, alternates: [['nb', '/']] }),
    page('/tjenester', { lang: 'no', title: 'Tjenester | Acme', main: '<h2>Tjenester</h2><p>Mye.</p>', nav: NAV_NO, alternates: [['en', '/en/services']], description: 'Det vi gjør.' }),
    page('/en/services', { lang: 'en', title: 'Services | Acme', main: '<h2>Services</h2><p>Lots.</p>', nav: NAV_EN, alternates: [['nb', '/tjenester']] }),
    page('/tjenester/rad', { lang: 'no', title: 'Råd | Acme', main: '<h2>Råd</h2><p>Gode råd.</p>', nav: NAV_NO }),
    page('/personvern', { lang: 'no', title: 'Personvern | Acme', main: '<p>Om personvern.</p>', nav: NAV_NO }),
    page('/aktuelt/2024/ny-side', { lang: 'no', title: 'Ny side | Acme', main: '<article><header><p>Kort.</p></header><figure><img src="/n.jpg" alt="N"></figure><p>Hele saken.</p><aside><h2>Les også</h2></aside></article>', nav: NAV_NO, article: true, published: '2024-05-01', description: 'Kort.' }),
  ]
  fs.writeFileSync(path.join(out, 'extract.json'), JSON.stringify({ version: 1, source: OLD + '/', pages, templates: [], nav: NAV_NO, footer: FOOTER }))
  fs.writeFileSync(path.join(out, 'inventory.json'), JSON.stringify({ version: 1, source: OLD + '/', pages: [] }))
  return out
}

test('refs are slugs, unique, and Norwegian letters are spelled out', () => {
  const used = new Set()
  assert.equal(makeRef('Råd og tjenester', used), 'rad-og-tjenester')
  assert.equal(makeRef('Råd og tjenester', used), 'rad-og-tjenester-2')
  assert.equal(makeRef('Ærlig talt', used), 'aerlig-talt')
  assert.equal(makeRef('', used, 'page'), 'page')
})

test('the kit blocks and their fields come from blocks.schema.json', () => {
  const b = kitBlocks(BLOCKS)
  assert.deepEqual([...b.keys()], ['hero', 'content'])
  assert.ok(b.get('content').has('background'))
  // A list's item fields too, as «list.field»: whether a grid's pictures take a link.
  const grid = kitBlocks({ definitions: { ImageGridBlock: { properties: { blockType: { const: 'imageGrid' }, images: { type: ['array', 'null'], items: { properties: { image: {}, link: {} } } } } } } })
  assert.ok(grid.get('imageGrid').has('images.link'))
  // A select's choices, as «field=value»: whether the kit has the grid's square look.
  const looks = kitBlocks({ definitions: { ImageGridBlock: { properties: { blockType: { const: 'imageGrid' }, look: { type: ['string', 'null'], enum: ['auto', 'photos', 'square', null] } } } } })
  assert.ok(looks.get('imageGrid').has('look=square') && !looks.get('imageGrid').has('look=icons'))
})

test('a measured section gets the nearest spacing step and a background', () => {
  const fields = new Set(['section', 'background'])
  assert.deepEqual(sectionSettings({ paddingTop: 62, paddingBottom: 0, background: 'rgb(20, 33, 61)' }, { m: '4rem', l: '6rem' }, fields), { section: { spaceTop: 'm', spaceBottom: 'none' }, background: 'dark' })
  assert.deepEqual(sectionSettings({ paddingTop: 100, paddingBottom: 90, background: 'rgba(0, 0, 0, 0)' }, { m: '4rem', l: '6rem' }, new Set(['section'])), { section: { spaceTop: 'l', spaceBottom: 'l' } })
})

test('the last block carries the space below the old page\'s last content', () => {
  const out = folder()
  const planFile = path.join(out, 'plan.json')
  const spacing = { s: '1.25rem', m: '1.75rem', l: '4.5rem', xl: '6.75rem' }
  const home = [{ heading: 'Velkommen', paddingTop: 0, paddingBottom: 0 }, { heading: 'Om', paddingTop: 0, paddingBottom: 72 }]
  const run = (templates) => {
    fs.writeFileSync(path.join(out, 'style.json'), JSON.stringify({ tokens: { spacing }, templates }))
    map(out, { planFile, blocksSchema: BLOCKS, planSchema: PLAN })
    const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
    return (ref) => plan.pages.find((p) => p.ref === ref).layout.no.at(-1).section
  }
  // Without it, the last section's own 72 px: nearest l.
  assert.equal(run({ home: { sections: home } })('home').spaceBottom, 'l')
  // 144 px between the last text and the end of main (the section's padding, a margin, and the
  // wrapper's padding before a closing band or the footer): nearest xl.
  const last = run({ home: { sections: home, trailing: 144 }, tjenester: { sections: [], trailing: 144 } })
  assert.equal(last('home').spaceBottom, 'xl')
  assert.equal(last('tjenester').spaceBottom, 'xl') // no section matched: still the page's bottom space
  assert.equal(last('personvern'), undefined) // a template that was not measured: nothing
})

test('map writes a plan: translations paired, the tree, articles, menus, footer and loop-free redirects', () => {
  const out = folder()
  const planFile = path.join(out, 'plan.json')
  const r = map(out, { planFile, blocksSchema: BLOCKS, planSchema: PLAN })
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  const byRef = Object.fromEntries(plan.pages.map((p) => [p.ref, p]))

  // Pages: the home pages and services pages are one page each in two languages (hreflang).
  assert.deepEqual(plan.pages.map((p) => p.ref).sort(), ['home', 'personvern', 'rad', 'tjenester'])
  assert.deepEqual(byRef.home.title, { no: 'Forside', en: 'Home' }) // the site name after « | » is dropped
  assert.equal(byRef.home.isHome, true)
  assert.deepEqual(byRef.tjenester.slug, { no: 'tjenester', en: 'services' })
  assert.deepEqual(byRef.tjenester.meta, { no: { description: 'Det vi gjør.' } })
  assert.equal(byRef.rad.parent, 'tjenester')
  assert.equal(byRef.home.layout.no[0].blockType, 'hero')

  // The services pages share a layout: it becomes a page template, in each language, with example text.
  assert.deepEqual(plan.pageTemplates.map((t) => [t.ref, t.name]), [['page-tjenester', 'Page (/tjenester/*)']])
  assert.deepEqual(Object.keys(plan.pageTemplates[0].layout).sort(), ['en', 'no'])
  assert.doesNotMatch(JSON.stringify(plan.pageTemplates), /Mye|Lots/)
  assert.match(JSON.stringify(plan.pageTemplates[0].layout.no), /Eksempeltekst/)
  assert.match(JSON.stringify(plan.pageTemplates[0].layout.en), /Example text/)
  assert.deepEqual(r.pageTemplates, ['Page (/tjenester/*)'])

  // The article: date, lead from its header, the first image as hero, no side content.
  assert.equal(plan.articles.length, 1)
  const a = plan.articles[0]
  assert.equal(a.publishedAt, '2024-05-01')
  assert.deepEqual(a.lead, { no: 'Kort.' })
  assert.equal(plan.media.find((m) => m.ref === a.heroImage).source, OLD + '/n.jpg')
  assert.equal(a.contentHtml.no, '<p>Hele saken.</p>')

  // Menus per language (pages only), phone and e-mail as contact settings, the rest in the footer.
  assert.deepEqual(plan.settings.nav, { no: [{ label: 'Tjenester', page: 'tjenester' }], en: [{ label: 'Services', page: 'tjenester' }] })
  assert.equal(plan.settings.phone, '55 12 34 56')
  assert.equal(plan.settings.email, 'post@acme.no')
  assert.deepEqual(plan.settings.footer.no[0], { heading: 'Acme AS', links: [{ label: 'Personvern', page: 'personvern' }] })
  assert.ok(r.todo.some((t) => t.kind === 'nav' && /Partner/.test(t.detail)))

  // Redirects: the Norwegian pages move under /no; English ones are already where they will be.
  assert.deepEqual(plan.redirects.map((x) => x.from).sort(), ['/personvern', '/tjenester', '/tjenester/rad'])
  assert.ok(plan.redirects.every((x) => x.permanent))
  // The article's old address has a year in it, so it will not be where the kit puts articles: a redirect by hand.
  assert.ok(r.todo.some((t) => t.kind === 'redirect' && t.page === '/aktuelt/2024/ny-side'))

  for (const f of ['map.json', 'map.html']) assert.ok(fs.existsSync(path.join(out, f)), f)
})

test('an article keeps the old page\'s own title and description for search engines', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'map-meta-'))
  const story = (slug, title, h1, description) => ({ ...page(`/stories/${slug}`, { lang: 'en', title, main: `<article><h1>${h1}</h1><p>The story.</p></article>`, article: true, published: '2024-05-01', description }), h1 })
  const pages = [
    story('a', '(Video) Our work | Acme', 'Our work', 'What we do, on film.'),
    story('b', 'Plain | Acme', 'Plain', undefined),
    { ...page('/stories/c', { lang: 'en', title: 'Linked | Acme', main: '<article><h1>Linked</h1><p>Met the <a href="https://council.example/">Council</a> today.</p><p>The story.</p></article>', article: true, published: '2024-05-01', description: 'Met the Council today.' }), h1: 'Linked' },
    page('/x', { lang: 'en', title: 'X | Acme', main: '<p>x</p>' }),
  ]
  fs.writeFileSync(path.join(out, 'extract.json'), JSON.stringify({ version: 1, source: OLD + '/', pages, templates: [], nav: [], footer: { text: '', links: [] } }))
  fs.writeFileSync(path.join(out, 'inventory.json'), JSON.stringify({ version: 1, source: OLD + '/', pages: [] }))
  const withMeta = { definitions: { text: { propertyNames: { enum: ['en'] } } }, properties: { articles: { items: { properties: { kind: { enum: ['news'] }, meta: {} } } } } }
  const planFile = path.join(out, 'plan.json')
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: withMeta })
  let plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  const art = (slug) => plan.articles.find((a) => a.slug.en === slug)
  assert.deepEqual(art('a').title, { en: 'Our work' })
  assert.deepEqual(art('a').meta, { en: { title: '(Video) Our work', description: 'What we do, on film.' } })
  assert.equal(art('b').meta, undefined)
  // A first paragraph with a link is not made the (plain text) lead: it stays in the text with its link.
  assert.equal(art('c').lead, undefined)
  assert.match(art('c').contentHtml.en, /<a href="https:\/\/council\.example\/">Council<\/a>/)
  assert.deepEqual(art('c').meta, { en: { description: 'Met the Council today.' } })
  // A kit without article meta keeps the old title as the article's.
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: { ...withMeta, properties: { articles: { items: { properties: { kind: { enum: ['news'] } } } } } } })
  plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  assert.deepEqual(art('a').title, { en: '(Video) Our work' })
  assert.equal(art('a').meta, undefined)
})

test('an article gets a list picture when the old list shows another crop or photo than its page', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'map-card-'))
  const IMG = 'https://img.example/nm'
  const list = '<section><h2>Stories</h2><ul>' +
    `<li><a href="/stories/a"><img src="${IMG}/a.jpg?w=640&h=480" alt="A"></a><h3>A</h3></li>` +
    `<li><a href="/stories/b"><img src="${IMG}/b.jpg?auto=format&w=733&h=550" alt="B whole"></a><h3>B</h3></li>` +
    '</ul></section><p>More below.</p>'
  const story = (slug, src) => page(`/stories/${slug}`, { lang: 'en', title: `${slug} | Acme`, main: `<article><figure><img src="${src}" alt="${slug}"></figure><p>The story.</p></article>`, article: true, published: '2024-05-01' })
  const pages = [
    page('/stories', { lang: 'en', title: 'Stories | Acme', main: list }),
    story('a', `${IMG}/a.jpg?w=1200`), // the same picture, larger
    story('b', `${IMG}/b.jpg?rect=882,0,2268,3024&w=900&h=1200`), // an upright crop of it
  ]
  fs.writeFileSync(path.join(out, 'extract.json'), JSON.stringify({ version: 1, source: OLD + '/', pages, templates: [], nav: [], footer: { text: '', links: [] } }))
  fs.writeFileSync(path.join(out, 'inventory.json'), JSON.stringify({ version: 1, source: OLD + '/', pages: [] }))
  const withCard = { definitions: { text: { propertyNames: { enum: ['en'] } } }, properties: { articles: { items: { properties: { kind: { enum: ['news'] }, cardImage: {} } } } } }
  const planFile = path.join(out, 'plan.json')
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: withCard })
  let plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  const art = (slug) => plan.articles.find((a) => a.slug.en === slug)
  assert.equal(art('a').cardImage, undefined)
  assert.equal(plan.media.find((m) => m.ref === art('b').cardImage).source, `${IMG}/b.jpg?auto=format&w=733&h=550`)
  // A kit without the field gets no list picture.
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: { ...withCard, properties: { articles: { items: { properties: { kind: { enum: ['news'] } } } } } } })
  plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  assert.equal(art('b').cardImage, undefined)
})

test('a page with an «In this page» list gets the contents list, in kits that have it', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'map-contents-'))
  const pages = [
    { ...page('/case', { lang: 'en', title: 'Case | Acme', main: '<h2>Background</h2><p>Some text.</p><h2>Results</h2><p>More.</p>' }), inPageNav: true },
    page('/other', { lang: 'en', title: 'Other | Acme', main: '<h2>Other</h2><p>Text.</p>' }),
  ]
  fs.writeFileSync(path.join(out, 'extract.json'), JSON.stringify({ version: 1, source: OLD + '/', pages, templates: [], nav: [], footer: { text: '', links: [] } }))
  fs.writeFileSync(path.join(out, 'inventory.json'), JSON.stringify({ version: 1, source: OLD + '/', pages: [] }))
  const schema = (props) => ({ definitions: { text: { propertyNames: { enum: ['en'] } } }, properties: { pages: { items: { properties: props } } } })
  const planFile = path.join(out, 'plan.json')
  const ofPage = (slug) => JSON.parse(fs.readFileSync(planFile, 'utf8')).pages.find((p) => p.slug?.en === slug)
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: schema({ contents: {} }) })
  assert.equal(ofPage('case').contents, true)
  assert.equal(ofPage('other').contents, undefined)
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: schema({}) })
  assert.equal(ofPage('case').contents, undefined)
})

test('the same picture at another size or format is the same picture; another crop is not', () => {
  assert.ok(samePicture('https://i.example/p.jpg?w=640&h=480', 'https://i.example/p.jpg?w=1400&fm=webp'))
  assert.ok(samePicture('https://acme.no/wp-content/uploads/p-300x200.jpg', 'https://acme.no/wp-content/uploads/p.jpg'))
  assert.ok(!samePicture('https://i.example/p.jpg?w=733', 'https://i.example/p.jpg?rect=882,0,2268,3024&w=900'))
  assert.ok(!samePicture('https://i.example/p.jpg', 'https://i.example/q.jpg'))
  assert.ok(!samePicture('https://i.example/p.jpg', ''))
})

test('map follows content.json: articles of their kind, tag lists as redirects, linked PDFs as documents, CMS people', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'map-content-'))
  const pages = [
    page('/', { lang: 'en', title: 'Home', main: '<h2>Hi</h2><p>Text.</p>' }),
    page('/videos', { lang: 'en', title: 'Videos', main: '<h2>Videos</h2><p>All.</p>' }),
    page('/videos/tag/india', { lang: 'en', title: 'India', main: '<h2>India</h2><p>Some.</p>' }),
    page('/impact/stories/ruth', { lang: 'en', title: 'Ruth', main: '<img src="https://acme.cdn.example/img/r.jpg" alt="Ruth"><p>Her story. <a href="https://acme.cdn.example/files/123e4567-e89b-12d3-a456-426614174000_Impact+Report+2024.pdf">here</a> and <a href="https://other.example/x.pdf">theirs</a>.</p>' }),
    page('/team', { lang: 'en', title: 'Team', main: '<section><h2>Board</h2><div><div class="c"><h3>Anders Misund</h3><p>Chair</p></div><div class="c"><h3>Oliver Siem</h3><p>Member</p></div></div></section><p>End.</p>' }),
  ]
  // The old site keeps its files on a CDN of its own: its pictures come from there, so its PDFs there are the site's.
  fs.writeFileSync(path.join(out, 'extract.json'), JSON.stringify({ version: 1, source: OLD + '/', pages, templates: [], nav: [], footer: { text: '', links: [] } }))
  fs.writeFileSync(path.join(out, 'inventory.json'), JSON.stringify({ version: 1, source: OLD + '/', pages: [] }))
  fs.writeFileSync(path.join(out, 'content.json'), JSON.stringify({
    types: [{ id: 'story', target: 'article', kind: 'story' }, { id: 'tag', target: 'taxonomy', listing: '/videos' }, { id: 'pages', target: 'page' }],
    pages: { '/': { type: 'pages' }, '/videos': { type: 'pages' }, '/team': { type: 'pages' }, '/videos/tag/india': { type: 'tag' }, '/impact/stories/ruth': { type: 'story', date: '2018-04-01' } },
    people: [{ name: 'Anders Misund', role: 'Chair of the Board', bio: 'Long career.' }, { name: 'Oliver Siem', role: 'Board member' }, { name: 'Left Already', role: 'Gone' }],
  }))
  const planSchema = { definitions: { text: { propertyNames: { enum: ['en'] } } }, properties: { articles: { items: { properties: { kind: { enum: ['news', 'story'] } } } }, documents: { items: { properties: { docType: { enum: ['report', 'other'] } } } }, redirects: { items: { properties: { toArticle: {} } } } } }
  const blocksSchema = { definitions: { ...BLOCKS.definitions, PeopleBlock: { properties: { blockType: { const: 'people' }, heading: {}, people: {}, layout: {} } } } }
  const planFile = path.join(out, 'plan.json')
  const r = map(out, { planFile, blocksSchema, planSchema, defaultLocale: 'en' })
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  assert.deepEqual(plan.articles.map((a) => [a.slug.en, a.kind, a.publishedAt]), [['ruth', 'story', '2018-04-01']])
  assert.ok(!plan.pages.some((p) => p.slug?.en === 'india'))
  assert.deepEqual(plan.redirects.filter((x) => !x.toPage || x.from.includes('tag')), [
    { from: '/impact/stories/ruth', toArticle: 'ruth', permanent: true },
    { from: '/videos/tag/india', toPage: 'videos', permanent: true },
  ])
  assert.deepEqual(plan.documents.map((d) => [d.source, d.title.en, d.docType]), [['https://acme.cdn.example/files/123e4567-e89b-12d3-a456-426614174000_Impact+Report+2024.pdf', 'Impact Report 2024', 'report']])
  assert.deepEqual(plan.people.map((x) => [x.name, x.role.en, x.bio?.en ?? null]), [['Anders Misund', 'Chair', 'Long career.'], ['Oliver Siem', 'Member', null]])
  assert.ok(r.todo.some((t) => t.kind === 'people' && /1 people in the CMS are on no people block: Left Already/.test(t.detail)))
})

test('map puts the design manual in the plan when the kit takes one: design-guide.json, else the drafts', () => {
  const out = folder()
  const planFile = path.join(out, 'plan.json')
  const withGuide = { ...PLAN, properties: { ...PLAN.properties, designGuide: { type: 'object' } } }
  // Nothing measured: no manual.
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: withGuide })
  assert.equal(JSON.parse(fs.readFileSync(planFile, 'utf8')).designGuide, undefined)
  // From theme.draft.json when style or guide has not written design-guide.json.
  fs.writeFileSync(path.join(out, 'theme.draft.json'), JSON.stringify({ theme: { colors: { ink: '#222222', background: '#ffffff' } }, notes: [] }))
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: withGuide })
  assert.deepEqual(JSON.parse(fs.readFileSync(planFile, 'utf8')).designGuide.colors, { ink: { value: '#222222' }, background: { value: '#ffffff' } })
  // design-guide.json as written, when there is one.
  fs.writeFileSync(path.join(out, 'design-guide.json'), JSON.stringify({ version: 1, rules: [] }))
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: withGuide })
  assert.deepEqual(JSON.parse(fs.readFileSync(planFile, 'utf8')).designGuide, { version: 1, rules: [] })
  // A kit without the field gets none.
  map(out, { planFile, blocksSchema: BLOCKS, planSchema: PLAN })
  assert.equal(JSON.parse(fs.readFileSync(planFile, 'utf8')).designGuide, undefined)
})
