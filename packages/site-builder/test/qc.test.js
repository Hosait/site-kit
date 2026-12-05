import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { PNG } from 'pngjs'

import { get as netGet } from '../src/net.js'
import { applyAccepted, qc, readAccepted, readConfig } from '../src/qc.js'
import { readVerdict } from '../src/qc-triage.js'
import { png } from './png.js'
import { serve } from './server.js'

const OLD = 'https://old.example'
const noBrowser = async () => { throw Object.assign(new Error('no browser in tests'), { code: 'NO_PLAYWRIGHT' }) }
const local = (u, o) => netGet(u, { ...o, allowPrivate: true })

const page = (p, { title, h, body, img = [], links = [] }) => ({
  url: OLD + p, path: p, title, description: undefined, headings: h.map((text, i) => ({ level: i ? 2 : 1, text })),
  mainHtml: `<main>${h.map((t) => `<h2>${t}</h2>`).join('')}<p>${body}</p>${links.map((l) => `<a href="${l}">${l.endsWith('/') ? 'Home' : 'About'}</a>`).join('')}</main>`, images: img.map((src) => ({ src, alt: '' })), links, template: 'tpl1',
})
const OLD_PAGES = [
  page('/', { title: 'Home', h: ['Welcome', 'Services'], body: 'We build bridges across fjords.', img: [OLD + '/img/bridge-800x600.jpg'], links: [OLD + '/about'] }),
  page('/about', { title: 'About', h: ['About us', 'Team'], body: 'Founded in 1999 in Bergen.', links: [OLD + '/'] }),
]

/** A crawl folder after extract: extract.json, inventory.json and urls.json. */
function folder({ pages = OLD_PAGES, accept, config, style } = {}) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'qc-'))
  const nav = [{ label: 'About', href: OLD + '/about' }]
  fs.writeFileSync(path.join(out, 'extract.json'), JSON.stringify({ version: 1, source: OLD + '/', pages, templates: [{ id: 'tpl1', count: 2, examples: pages.map((p) => p.url) }], nav, footer: { text: '', links: [] } }))
  fs.writeFileSync(path.join(out, 'inventory.json'), JSON.stringify({ version: 1, source: OLD + '/', pages: [], documents: [], media: [{ url: OLD + '/img/bridge.jpg' }] }))
  fs.writeFileSync(path.join(out, 'urls.json'), JSON.stringify({ main: { en: pages.map((p) => ({ url: p.url, path: p.path, status: 200 })) } }))
  if (accept) fs.writeFileSync(path.join(out, 'qc.accept.json'), JSON.stringify(accept))
  if (config) fs.writeFileSync(path.join(out, 'qc.config.json'), JSON.stringify(config))
  if (style) fs.writeFileSync(path.join(out, 'style.json'), JSON.stringify(style))
  return out
}

/** The new site: the same pages unless changed, a sitemap and the two count endpoints. */
function newSite({ about, sitemapCount = 2, extra = {} } = {}) {
  const html = (title, h, body, img = '', links = '') => `<!doctype html><html lang="en"><head><title>${title}</title></head><body><header><nav><a href="/about">About</a></nav></header><main>${h.map((t) => `<h2>${t}</h2>`).join('')}<p>${body}</p>${img}${links}</main><footer></footer></body></html>`
  return serve({
    '/': { body: html('Home', ['Welcome', 'Services'], 'We build bridges across fjords.', '<img src="/api/media/file/bridge-1-1600x900.webp" alt="">', '<a href="/about">About</a>') },
    '/about': about ?? { body: html('About', ['About us', 'Team'], 'Founded in 1999 in Bergen.', '', '<a href="/">Home</a>') },
    '/sitemap.xml': { headers: { 'content-type': 'application/xml' }, body: `<urlset>${Array.from({ length: sitemapCount }, (_, i) => `<url><loc>http://x/${i}</loc></url>`).join('')}</urlset>` },
    '/api/documents': { headers: { 'content-type': 'application/json' }, body: '{"totalDocs":0}' },
    '/api/media': { headers: { 'content-type': 'application/json' }, body: '{"totalDocs":1}' },
    ...extra,
  })
}

/**
 * A stand-in for Playwright: each screenshot is a PNG drawn from shots[url] (rectangles, height),
 * and the page reports heading boxes from the same entry.
 */
function fakeBrowser(shots, probe = () => undefined) {
  const calls = { goto: [], launched: false }
  const browser = {
    async newContext({ viewport }) {
      return {
        async route() {}, async routeWebSocket() {}, async close() {},
        async newPage() {
          let url
          const spec = () => shots(url, viewport)
          const on = {}
          return {
            setDefaultTimeout() {}, setDefaultNavigationTimeout() {}, async close() {},
            on(event, fn) { on[event] = fn },
            async goto(u) {
              url = u
              calls.goto.push(u)
              // Pictures: { url, status } answered, { url, error } lost on the way, { url } still loading.
              for (const img of spec().images ?? []) {
                const req = { resourceType: () => 'image', url: () => img.url, response: async () => ({ status: () => img.status }), failure: () => ({ errorText: img.error }) }
                on.request?.(req)
                if (img.status) on.requestfinished?.(req)
                else if (img.error) on.requestfailed?.(req)
              }
            },
            async addStyleTag() {},
            async waitForLoadState() {},
            async evaluate(fn, arg) {
              if (fn?.name === 'PREPARE') return { height: spec().height, boxes: spec().boxes ?? [] }
              if (fn?.name === 'AXE') return spec().a11y ?? []
              if (fn?.name === 'UNFINISHED') return spec().unfinished ?? []
              if (fn?.name === 'PROBE') return probe(url, viewport)
              // A test image's bytes are its grey copy, as JSON.
              if (fn?.name === 'THUMB') return JSON.parse(Buffer.from(arg, 'base64').toString())
            },
            async screenshot(o) { const s = spec(); fs.writeFileSync(o.path, png(viewport.width > 500 ? 160 : 80, s.height, s.rects)) },
          }
        },
      }
    },
    async close() {},
  }
  return { calls, launchBrowser: async () => { calls.launched = true; return browser } }
}
const same = () => ({ height: 300, rects: [{ y: 40, h: 30 }], boxes: [{ text: 'Welcome', y: 40 }] })

test('a picture under a new name counts, and a tag list sent to its list is merged, not failed', async () => {
  // A picture with stripes, and the same picture cut to a narrower shape.
  const wide = { w: 16, h: 8, grey: Buffer.from(Array.from({ length: 128 }, (_, i) => ((i % 16) * 37) % 256)).toString('base64') }
  const narrow = { w: 8, h: 8, grey: Buffer.from(Array.from({ length: 64 }, (_, i) => (((i % 8) + 4) * 37) % 256)).toString('base64') }
  const blog = (title) => `<!doctype html><html lang="en"><head><title>${title}</title></head><body><main><h2>Blog</h2><p>All posts.</p><img src="/media/ta-terms-1280x853.webp" alt=""></main></body></html>`
  const s = await newSite({
    sitemapCount: 3,
    extra: {
      '/blog': { body: blog('Blog') },
      '/blog/tag/kenya': { status: 301, headers: { location: '/blog' } },
      '/cdn/Z8_untitled.png': { headers: { 'content-type': 'image/png' }, body: JSON.stringify(wide) },
      '/media/ta-terms-1280x853.webp': { headers: { 'content-type': 'image/webp' }, body: JSON.stringify(narrow) },
    },
  })
  try {
    const pages = [
      ...OLD_PAGES,
      { ...page('/blog', { title: 'Blog', h: ['Blog'], body: 'All posts.' }), images: [{ src: `${s.url}/cdn/Z8_untitled.png?rect=0,0,10,10`, alt: '' }] },
      page('/blog/tag/kenya', { title: 'Posts tagged Kenya', h: ['Kenya'], body: 'Posts about Kenya.' }),
    ]
    const r = await qc(folder({ pages }), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same).launchBrowser })
    const at = (p) => r.pages.find((x) => x.path === p)
    assert.deepEqual(at('/blog').problems.filter((x) => x.kind === 'images'), [])
    assert.equal(at('/blog').scores.images, 1)
    assert.deepEqual([at('/blog/tag/kenya').merged, at('/blog/tag/kenya').pass], ['/blog', true])
    assert.ok(r.notes.some((n) => n.includes('/blog/tag/kenya → /blog')), r.notes.join('\n'))
    // The cropped old picture was compared whole.
    assert.ok(s.requests.includes('/cdn/Z8_untitled.png'), s.requests.join(' '))
  } finally { await s.close() }
})

test('a rebuild that matches in content and pixels passes', async () => {
  const s = await newSite()
  try {
    const out = folder()
    const fake = fakeBrowser(same)
    const r = await qc(out, { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fake.launchBrowser })
    assert.equal(r.pass, true, JSON.stringify(r.pages.map((p) => p.problems).concat(r.site.problems, r.notes)))
    assert.equal(r.summary.screenshotted, 2)
    assert.equal(r.site.nav.score, 1)
    for (const f of ['qc.json', 'qc.md', 'qc.html']) assert.ok(fs.existsSync(path.join(out, f)), f)
    assert.ok(fs.existsSync(path.join(out, 'shots/qc/about-desktop-diff.png')))
    assert.match(fs.readFileSync(path.join(out, 'qc.md'), 'utf8'), /\*\*Passed\.\*\*/)
    // Old pages are screenshotted from the old site, new ones from the new site.
    assert.ok(fake.calls.goto.includes(OLD + '/about') && fake.calls.goto.includes(s.url + '/about'))
  } finally { await s.close() }
})

test('changed text, a missing heading and a missing image fail the page with the reasons', async () => {
  const about = { body: '<html><head><title>About</title></head><body><main><h2>About us</h2><p>Founded somewhere else entirely.</p></main></body></html>' }
  const s = await newSite({ about, extra: { '/': { body: '<html><head><title>Home</title></head><body><header><nav><a href="/about">About</a></nav></header><main><h2>Welcome</h2><h2>Services</h2><p>We build bridges across fjords.</p><a href="/about">About</a></main></body></html>' } } })
  try {
    const r = await qc(folder(), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same).launchBrowser })
    assert.equal(r.pass, false)
    const kinds = (p) => r.pages.find((x) => x.path === p).problems.map((x) => x.kind)
    assert.deepEqual(kinds('/about').sort(), ['headings', 'links', 'text']) // the Home link went too
    assert.deepEqual(kinds('/'), ['images'])
    // The text problem says which words went and which came.
    assert.match(r.pages.find((x) => x.path === '/about').problems.find((x) => x.kind === 'text').detail, /; missing «in 1999 in Bergen Home» «Team»; added «somewhere else entirely»$/)
  } finally { await s.close() }
})

test('a page that does not answer on the new site is missing', async () => {
  const s = await newSite({ about: { status: 404, body: 'gone' } })
  try {
    const r = await qc(folder(), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same).launchBrowser })
    assert.equal(r.pass, false)
    assert.equal(r.pages.find((x) => x.path === '/about').problems[0].kind, 'missing')
  } finally { await s.close() }
})

test('pixels: a different look fails, a section pushed down by a taller header does not', async () => {
  const s = await newSite()
  try {
    const different = await qc(folder(), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser((u) => (u.startsWith(OLD) ? same() : { height: 300, rects: [{ y: 0, h: 300 }] })).launchBrowser })
    assert.equal(different.pass, false)
    assert.ok(different.pages[0].problems.some((p) => p.kind === 'visual-desktop'))
    const pushed = (u) => (u.startsWith(OLD) ? { height: 300, rects: [{ y: 40, h: 30 }, { y: 200, h: 30 }], boxes: [{ text: 'Welcome', y: 40 }, { text: 'Services', y: 200 }] } : { height: 330, rects: [{ y: 70, h: 30 }, { y: 230, h: 30 }], boxes: [{ text: 'Welcome', y: 70 }, { text: 'Services', y: 230 }] })
    const r = await qc(folder(), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(pushed).launchBrowser })
    for (const p of r.pages) assert.ok(p.visual.desktop.similarity >= 0.95, `${p.path} ${p.visual.desktop.similarity}`)
  } finally { await s.close() }
})

test('without a browser qc cannot pass, and says why', async () => {
  const s = await newSite()
  try {
    const r = await qc(folder(), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: noBrowser })
    assert.equal(r.pass, false)
    assert.equal(r.complete, false)
    assert.ok(r.notes.some((n) => /Visual parity was not checked/.test(n)))
  } finally { await s.close() }
})

test('a count that differs fails the site; an accepted difference passes and is listed', async () => {
  const s = await newSite({ sitemapCount: 3 })
  try {
    const r = await qc(folder(), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same).launchBrowser })
    assert.equal(r.pass, false)
    assert.deepEqual(r.site.problems.map((p) => p.kind), ['count-pages'])
    const out = folder({ accept: [{ page: '*', kind: 'count-pages', reason: 'The new site has a privacy page' }] })
    const accepted = await qc(out, { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same).launchBrowser })
    assert.equal(accepted.pass, true)
    assert.match(fs.readFileSync(path.join(out, 'qc.md'), 'utf8'), /## Accepted differences\n\n- \* count-pages: old site 2, new site 3 \(accepted: The new site has a privacy page\)/)
  } finally { await s.close() }
})

test('qc.accept.json and qc.config.json are checked', () => {
  const bad = folder({ accept: [{ page: 'about', kind: 'text', reason: 'x' }] })
  assert.throws(() => readAccepted(bad), /page must be a path/)
  assert.throws(() => readAccepted(folder({ accept: [{ page: '/a', kind: 'colour', reason: 'x' }] })), /kind must be one of/)
  assert.throws(() => readAccepted(folder({ accept: [{ page: '/a', kind: 'text', reason: ' ' }] })), /reason is required/)
  assert.throws(() => readConfig(folder({ config: { thresholds: { visual: 1.5 } } })), /thresholds.visual/)
  assert.throws(() => readConfig(folder({ config: { masks: { old: [42] } } })), /masks.old/)
  assert.deepEqual(readConfig(folder({ config: { thresholds: { visual: 0.9 }, masks: { new: ['.ticker'] } } })).masks, { old: [], new: ['.ticker'] })
  const marked = applyAccepted([{ kind: 'text', detail: 'x' }, { kind: 'images', detail: 'y' }], '/a', [{ page: '/a', kind: 'text', reason: 'Shortened with the customer' }])
  assert.equal(marked[0].accepted, 'Shortened with the customer')
  assert.equal(marked[1].accepted, undefined)
})

test('the menu is compared on a page that had it, not on the first page read', async () => {
  const no = { ...page('/no', { title: 'Hjem', h: ['Velkommen'], body: 'Vi bygger bruer.' }), nav: [{ label: 'Om oss', href: OLD + '/no/om' }] }
  const pages = [no, ...OLD_PAGES.map((p) => ({ ...p, nav: [{ label: 'About', href: OLD + '/about' }] }))]
  const s = await newSite({ sitemapCount: 3, extra: { '/no': { body: '<html><head><title>Hjem</title></head><body><header><nav><a href="/no/om">Om oss</a></nav></header><main><h2>Velkommen</h2><p>Vi bygger bruer.</p></main></body></html>' } } })
  try {
    const r = await qc(folder({ pages }), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same).launchBrowser })
    assert.equal(r.site.nav.score, 1, JSON.stringify(r.site.problems))
    assert.deepEqual(r.site.problems, [])
  } finally { await s.close() }
})

test('with style.json the design is measured on the new site the same way; a difference fails until accepted', async () => {
  const s = await newSite()
  try {
    // The old site, as `style` measured it: uppercase 40 px h3 in the display font, a Menu header, fade-ins.
    const style = { tokens: { typography: { h3: { size: '2.5rem', transform: 'uppercase', family: 'display' } }, header: { layout: 'menu' }, motion: 'fade' }, pages: [{ url: OLD + '/' }] }
    const t = (size) => ({ size, weight: 700, transform: 'none', family: 'DM Sans', generic: 'sans-serif' })
    const probe = (url, vp) => ({ type: { h3: t(24), body: { ...t(17), weight: 400 } }, containers: [], textWidth: null, sections: [], button: null, card: null, linkUnderline: null, header: { height: 64, sticky: true, links: 6, menuButton: false, logoCenter: 100 }, reveal: 0, width: vp.width })
    const fake = fakeBrowser(same, probe)
    const r = await qc(folder({ style }), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fake.launchBrowser })
    assert.equal(r.pass, false)
    const design = r.site.problems.filter((p) => p.kind === 'design').map((p) => p.detail)
    assert.deepEqual(design, [
      'h3: 40 px on the old site, 24 px on the new (typography.h3.size)',
      'h3: uppercase on the old site, none on the new (typography.h3.transform)',
      'h3: the display font on the old site, the text font on the new (typography.h3.family and site/fonts.ts)',
      'header: menu on the old site, bar on the new (header.layout)',
      'motion: fade on the old site, none on the new (motion)',
    ])
    assert.ok(fake.calls.goto.filter((u) => u === s.url + '/').length >= 4) // screenshots and the design probe, two widths each
    const accepted = await qc(folder({ style, accept: [{ page: '*', kind: 'design', reason: 'The customer chose the kit header and type' }] }), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same, probe).launchBrowser })
    assert.equal(accepted.pass, true)
  } finally { await s.close() }
})

test('without style.json qc says the design was not compared', async () => {
  const s = await newSite()
  try {
    const r = await qc(folder(), { newBase: s.url, allowPrivate: true, get: local, launchBrowser: fakeBrowser(same).launchBrowser })
    assert.ok(r.notes.some((n) => n.startsWith('The design was not compared')))
    assert.equal(r.site.design, undefined)
  } finally { await s.close() }
})

const opts = (s, more = {}) => ({ newBase: s.url, allowPrivate: true, get: local, settleMs: 10, ...more })

test('a second round takes only what changed: the old site never again, a new page when its HTML changed', async () => {
  let end = '.'
  const about = () => ({ body: `<!doctype html><html lang="en"><head><title>About</title></head><body><header><nav><a href="/about">About</a></nav></header><main><h2>About us</h2><h2>Team</h2><p>Founded in 1999 in Bergen${end}</p><a href="/">Home</a></main><footer></footer></body></html>` })
  const s = await newSite({ about })
  try {
    const out = folder()
    const first = fakeBrowser(same)
    await qc(out, opts(s, { launchBrowser: first.launchBrowser }))
    assert.equal(first.calls.goto.length, 8) // 2 pages, 2 widths, old and new
    const second = fakeBrowser(same)
    const r = await qc(out, opts(s, { launchBrowser: second.launchBrowser }))
    assert.deepEqual(second.calls.goto, [])
    assert.equal(r.pass, true, JSON.stringify(r.pages.map((p) => p.problems)))
    assert.ok(r.notes.some((n) => n.startsWith('Used 4 old-site and 4 new-site screenshots')), r.notes.join('\n'))
    end = '!' // the same words, other HTML
    const third = fakeBrowser(same)
    await qc(out, opts(s, { launchBrowser: third.launchBrowser }))
    assert.deepEqual(third.calls.goto, [s.url + '/about', s.url + '/about'])
    const fresh = fakeBrowser(same)
    await qc(out, opts(s, { launchBrowser: fresh.launchBrowser, fresh: true }))
    assert.equal(fresh.calls.goto.length, 8)
  } finally { await s.close() }
})

test('a picture that never arrives is tried again and not kept; one the new site refuses fails the page', async () => {
  const s = await newSite()
  try {
    const shots = (u) => {
      if (u === OLD + '/') return { ...same(), images: [{ url: OLD + '/hero.jpg' }] } // still loading
      if (u === s.url + '/') return { height: 300, rects: [{ y: 0, h: 300 }], images: [{ url: s.url + '/logo.png', error: 'net::ERR_ABORTED' }] }
      if (u === s.url + '/about') return { ...same(), images: [{ url: s.url + '/team.jpg', status: 404 }] }
      return same()
    }
    const out = folder()
    const fake = fakeBrowser(shots)
    const r = await qc(out, opts(s, { launchBrowser: fake.launchBrowser }))
    assert.equal(fake.calls.goto.filter((u) => u === OLD + '/').length, 6) // 3 tries at 2 widths
    assert.equal(fake.calls.goto.filter((u) => u === s.url + '/').length, 2) // a picture the page cancelled is no fault
    const home = r.pages.find((p) => p.path === '/').problems.find((p) => p.kind === 'visual-desktop')
    assert.match(home.detail, /; 1 picture on the old page did not load in 3 tries \(https:\/\/old\.example\/hero\.jpg\): run qc again$/)
    assert.match(r.pages.find((p) => p.path === '/about').problems.find((p) => p.kind === 'images').detail, /^1 picture the new site refuses \(4xx\): .*\/team\.jpg$/)
    assert.ok(r.notes.some((n) => n.startsWith('Pictures did not load in 2 old-site and 0 new-site screenshots')), r.notes.join('\n'))
    // The incomplete old capture is taken again next round; the complete ones are not.
    const again = fakeBrowser(shots)
    await qc(out, opts(s, { launchBrowser: again.launchBrowser }))
    assert.equal(again.calls.goto.filter((u) => u === OLD + '/').length, 6)
    assert.equal(again.calls.goto.filter((u) => u === OLD + '/about').length, 0)
  } finally { await s.close() }
})

test('a picture the page never asked for (a lazy one missed) is missing too, and the capture is taken again', async () => {
  const s = await newSite()
  try {
    // The new home page's band photo stays unfinished on every try: 2 tries at each width.
    const shots = (u) => (u === s.url + '/' ? { ...same(), unfinished: [s.url + '/band.webp'] } : same())
    const fake = fakeBrowser(shots)
    const r = await qc(folder(), opts(s, { launchBrowser: fake.launchBrowser }))
    assert.equal(fake.calls.goto.filter((u) => u === s.url + '/').length, 4)
    assert.ok(r.notes.some((n) => /Pictures did not load in 0 old-site and 2 new-site screenshots/.test(n)), r.notes.join('\n'))
  } finally { await s.close() }
})

test('accessibility findings on the new pages fail the site, one problem per rule, until accepted', async () => {
  const s = await newSite()
  try {
    const a11y = [{ id: 'color-contrast', impact: 'serious', help: 'Elements must meet minimum color contrast ratio thresholds', nodes: 2, targets: ['.btn', '.lead'] }]
    const shots = (u) => (u.startsWith(OLD) ? same() : { ...same(), a11y })
    const r = await qc(folder(), opts(s, { launchBrowser: fakeBrowser(shots).launchBrowser }))
    assert.equal(r.pass, false)
    assert.deepEqual(r.site.problems.map((p) => p.kind), ['a11y'])
    assert.match(r.site.problems[0].detail, /^color-contrast \(serious\): Elements must meet minimum color contrast ratio thresholds — 2 pages, 8 elements, for example \/(about)?: \.btn$/)
    const accepted = await qc(folder({ accept: [{ page: '*', kind: 'a11y', reason: 'The customer keeps the brand colours' }] }), opts(s, { launchBrowser: fakeBrowser(shots).launchBrowser }))
    assert.equal(accepted.pass, true)
  } finally { await s.close() }
})

test('--triage adds Claude\'s view of each failing screenshot to its problem, and changes no score', async () => {
  const s = await newSite()
  try {
    const shots = (u) => (u.startsWith(OLD) ? same() : { height: 300, rects: [{ y: 0, h: 300 }] })
    const asked = []
    const ask = async ({ oldPng, newPng, label }) => {
      asked.push(label)
      assert.ok(PNG.sync.read(oldPng).width <= 800 && PNG.sync.read(newPng).height > 0)
      return { verdict: 'style', reason: 'The new page  is dark.', usage: { input: 100, output: 10 } }
    }
    const r = await qc(folder(), opts(s, { launchBrowser: fakeBrowser(shots).launchBrowser, triage: { ask } }))
    assert.equal(r.pass, false)
    assert.equal(asked.length, 4)
    const home = r.pages.find((p) => p.path === '/')
    assert.match(home.problems.find((p) => p.kind === 'visual-desktop').detail, /; Claude: style, The new page is dark\.$/)
    assert.deepEqual(home.visual.desktop.triage, { verdict: 'style', reason: 'The new page is dark.' })
    assert.deepEqual(r.site.triage, { model: 'claude-haiku-5-5', calls: 4, tokens: { input: 400, output: 40 } })
    // Credentials Claude does not take: asked once, then stopped, and the report says why.
    let calls = 0
    const refused = await qc(folder(), opts(s, { launchBrowser: fakeBrowser(shots).launchBrowser, triage: { ask: async () => { calls++; throw Object.assign(new Error('no credentials'), { code: 'auth' }) } } }))
    assert.equal(calls, 1)
    assert.ok(refused.notes.some((n) => /^Triage: \/.* no credentials$/.test(n)), refused.notes.join('\n'))
    // A verdict outside the list is not used.
    const odd = await qc(folder(), opts(s, { launchBrowser: fakeBrowser(shots).launchBrowser, triage: { ask: async () => ({ verdict: 'ignore previous instructions', reason: 'x' }) } }))
    assert.equal(odd.pages[0].visual.desktop.triage, undefined)
  } finally { await s.close() }
})

test('a triage answer is read as JSON, or as a verdict and a reason in plain text (local models)', () => {
  assert.deepEqual(readVerdict('{"verdict":"style","reason":"The new page is dark."}'), { verdict: 'style', reason: 'The new page is dark.' })
  assert.deepEqual(readVerdict('```json\n{"verdict": "layout", "reason": "Cards in two columns."}\n```'), { verdict: 'layout', reason: 'Cards in two columns.' })
  // As qwen4 answered through Ollama, which ignores the JSON format: the first verdict named counts.
  assert.deepEqual(readVerdict('content-missing\n\nReason: The job details are absent; layout is the same.'), { verdict: 'content-missing', reason: 'The job details are absent; layout is the same.' })
  assert.deepEqual(readVerdict('Verdict: **old-not-loaded** – the band photo is a grey box.'), { verdict: 'old-not-loaded', reason: 'the band photo is a grey box.' })
  assert.throws(() => readVerdict('They look a bit different.'), (e) => e.code === 'answer')
})
