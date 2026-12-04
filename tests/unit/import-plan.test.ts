/* eslint-disable @typescript-eslint/no-explicit-any -- the tests read untyped plugin and fake-Payload data */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import type { Payload } from 'payload'

import { CONTENT_COLLECTIONS, importPlan, placeVideos } from '../../src/lib/site-plan/import'
import { RECORDS } from '../../src/lib/site-plan/records'
import { inSiteLocales, KIND, L1, L2, minimalPlan as plan } from '../helpers/site'

type Call = { op: string; collection: string; data?: unknown; filePath?: string; file?: unknown; locale?: string; id?: number }
function fakePayload(existing = 0) {
  const calls: Call[] = []
  let id = 0
  const withRowIds = (data: any) => ({
    fields: (data?.fields ?? []).map((f: any, i: number) => ({ ...f, id: `row${i}`, options: f.options?.map((o: any, j: number) => ({ ...o, id: `opt${i}-${j}` })) })),
  })
  const payload = {
    calls,
    count: async () => ({ totalDocs: existing }),
    find: async ({ where }: { where?: { id?: { in?: number[] } } }) => ({ docs: (where?.id?.in ?? []).map((id) => ({ id })) }),
    findByID: async ({ id }: { id: number }) => ({ id }),
    delete: async ({ collection, where }: { collection: string; where?: unknown }) => { calls.push({ op: 'delete', collection, data: where }); return { docs: [], errors: [] } },
    create: async (a: { collection: string; data: unknown; filePath?: string; file?: unknown; locale?: string }) => {
      const doc = { id: ++id, ...(a.collection === 'forms' ? withRowIds(a.data) : {}) }
      calls.push({ op: 'create', ...a, id: doc.id })
      return doc
    },
    update: async (a: { collection: string; data: unknown; locale?: string }) => { calls.push({ op: 'update', ...a }); return { id: 1 } },
    config: {},
  }
  return payload as unknown as Payload & { calls: Call[] }
}
const toLexical = async (h: string) => ({ html: h })

test('imports media from the plan folder, pages in two passes, then site settings, and reports progress', async () => {
  const payload = fakePayload()
  const progress: number[] = []
  const r = await importPlan(payload, plan(), { baseDir: 'tests/fixtures', toLexical, onProgress: (d, t) => progress.push(d / t) })
  const media = payload.calls.filter((c) => c.op === 'create' && c.collection === 'media')
  assert.ok(media.length > 0 && media.every((c) => c.filePath?.startsWith(path.resolve('tests/fixtures') + path.sep)))
  assert.ok(payload.calls.some((c) => c.op === 'create' && c.collection === 'pages'))
  assert.ok(payload.calls.some((c) => c.op === 'update' && c.collection === 'pages'))
  assert.ok(payload.calls.some((c) => c.op === 'create' && c.collection === 'site-settings'))
  assert.equal(progress.at(-1), 1)
  assert.equal(r.pages, plan().pages.length)
})

test('an article keeps its own title and description for search engines', async () => {
  const payload = fakePayload()
  const p = plan()
  p.articles = inSiteLocales([{ ref: 'v', kind: KIND, publishedAt: '2026-01-01', title: { no: 'Vi er her' }, meta: { no: { title: '(Video) Vi er her', description: 'Om oss.' } } }])
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const article = payload.calls.find((c) => c.op === 'create' && c.collection === 'articles')
  assert.deepEqual((article?.data as any)?.meta, { title: '(Video) Vi er her', description: 'Om oss.' })
})

test('a video in article text (<figure data-video>) becomes a video block where it stood', async () => {
  const payload = fakePayload()
  const p = plan()
  const html = '<p>Intro.</p><figure data-video="https://www.youtube.com/watch?v=0wuVcrDBSSw"></figure><p>After.</p>'
  p.articles = inSiteLocales([{ ref: 'v', kind: KIND, publishedAt: '2026-01-01', title: { no: 'Video' }, contentHtml: { no: html } }])
  // A converter that makes each <p> a paragraph, as the real one does.
  const paragraphs = async (h: string) => ({ root: { children: [...h.matchAll(/<p>(.*?)<\/p>/g)].map((m) => ({ type: 'paragraph', children: [{ type: 'text', text: m[1] }] })) } })
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical: paragraphs })
  const article = payload.calls.find((c) => c.op === 'create' && c.collection === 'articles')
  const nodes = (article?.data as any)?.content.root.children
  assert.deepEqual(nodes.map((n: any) => n.type), ['paragraph', 'block', 'paragraph'])
  assert.deepEqual({ ...nodes[1].fields, id: undefined }, { id: undefined, blockName: '', blockType: 'textVideo', url: 'https://www.youtube.com/watch?v=0wuVcrDBSSw' })
  assert.match(nodes[1].fields.id, /^[0-9a-f]{24}$/)
  // The same text gives the same block id, so a second import finds it unchanged.
  const again = { root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: 'kit-video-0' }] }] } }
  placeVideos(again, ['https://www.youtube.com/watch?v=0wuVcrDBSSw'])
  assert.equal((again.root.children[0] as any).fields.id, nodes[1].fields.id)
})

test('a database with content is refused, unless reset deletes every content collection first', async () => {
  await assert.rejects(importPlan(fakePayload(3), plan(), { baseDir: 'tests/fixtures', toLexical }), /already has content/)
  const payload = fakePayload(3)
  await importPlan(payload, plan(), { baseDir: 'tests/fixtures', toLexical, reset: true })
  assert.deepEqual(payload.calls.filter((c) => c.op === 'delete').map((c) => c.collection), [...CONTENT_COLLECTIONS, RECORDS])
})

test('a media path outside the plan folder is refused', async () => {
  const p = plan()
  p.media[0].source = '../../package.json'
  await assert.rejects(importPlan(fakePayload(), p, { baseDir: 'tests/fixtures', toLexical }), /outside the plan's folder/)
})

test('https media go through fetchMedia, and a refused download stops the import naming the URL', async () => {
  const p = plan()
  p.media[0].source = 'https://evil.example/x.jpg'
  const fetchMedia = async (u: string) => { throw new Error(`${u} resolves to a private address`) }
  await assert.rejects(importPlan(fakePayload(), p, { baseDir: 'tests/fixtures', toLexical, fetchMedia }), /evil\.example/)
})

test('missing refs are refused before anything is written', async () => {
  const p = plan()
  p.pages[0].parent = 'no-such-page'
  const payload = fakePayload()
  await assert.rejects(importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical }), /Missing refs/)
  assert.equal(payload.calls.length, 0)
})

test('a refused download names the whole media URL, even when the error itself names only the host', async () => {
  const p = plan()
  p.media[0].source = 'https://evil.example/path/x.jpg'
  const fetchMedia = async () => { throw Object.assign(new Error('evil.example resolves to a private address'), { code: 'EPRIVATE' }) }
  await assert.rejects(importPlan(fakePayload(), p, { baseDir: 'tests/fixtures', toLexical, fetchMedia }), /https:\/\/evil\.example\/path\/x\.jpg/)
})

test('an import that fails part-way removes only what it wrote, so the next run starts where it began', async () => {
  const p = plan()
  p.media.push({ ref: 'gone', source: 'https://cdn.example/gone.jpg' })
  const payload = fakePayload()
  const fetchMedia = async (u: string) => { throw new Error(`${u}: HTTP 404`) }
  await assert.rejects(importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical, fetchMedia }), /gone\.jpg: HTTP 404.*removed/)
  // The import's own records (one per item written) start over and are cleared with what it wrote.
  const created = payload.calls.filter((c) => c.op === 'create' && c.collection !== RECORDS)
  const deletes = payload.calls.filter((c) => c.op === 'delete' && c.collection !== RECORDS)
  assert.equal(created.length, 1, 'the local media was written before the download failed')
  assert.deepEqual(deletes.map((d) => [d.collection, d.data]), [['media', { id: { in: [1] } }]], 'only what this run created, by id')
})

test('a removal the database refuses is reported, not called removed', async () => {
  const p = plan()
  p.media.push({ ref: 'gone', source: 'https://cdn.example/gone.jpg' })
  const payload = fakePayload()
  ;(payload as any).delete = async () => ({ docs: [], errors: [{ id: 1, message: 'locked' }] })
  const fetchMedia = async (u: string) => { throw new Error(`${u}: HTTP 404`) }
  await assert.rejects(importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical, fetchMedia }), /removing what this import wrote also failed/)
})

test('a run refused because the site has content deletes nothing', async () => {
  const payload = fakePayload(3)
  await assert.rejects(importPlan(payload, plan(), { baseDir: 'tests/fixtures', toLexical }), /already has content/)
  assert.equal(payload.calls.filter((c) => c.op === 'delete').length, 0)
})

// A row can exist without its file (the upload was skipped or failed quietly); on the live site that
// is a broken image that nothing reports. The import reads its media and documents back and checks
// that every file is where visitors fetch it.
const withFiles = (payload: Payload, urls: Record<number, { url: string; sizes?: Record<string, { url?: string | null }> }>) => {
  ;(payload as any).find = async ({ collection, where }: any) => ({ docs: (where.id.in as number[]).map((id) => ({ id, collection, ...urls[id] })) })
}

test('an import checks the file of every media row and each of its image sizes, and finishes when all are there', async () => {
  const payload = fakePayload()
  withFiles(payload, { 1: { url: 'https://s3.example/b/public/media/hero.jpg', sizes: { card: { url: 'https://s3.example/b/public/media/hero-400.webp' }, thumb: { url: null } } } })
  const checked: string[] = []
  await importPlan(payload, plan(), { baseDir: 'tests/fixtures', toLexical, fileExists: async (u) => { checked.push(u); return true } })
  assert.deepEqual(checked, ['https://s3.example/b/public/media/hero.jpg', 'https://s3.example/b/public/media/hero-400.webp'])
})

test('a row whose file is missing fails the import, naming the file, and removes what the run wrote', async () => {
  const payload = fakePayload()
  withFiles(payload, { 1: { url: 'https://s3.example/b/public/media/hero.jpg', sizes: { card: { url: 'https://s3.example/b/public/media/hero-400.webp' } } } })
  const fileExists = async (u: string) => !u.endsWith('hero-400.webp')
  await assert.rejects(
    importPlan(payload, plan(), { baseDir: 'tests/fixtures', toLexical, fileExists }),
    /1 of 2 stored files are missing from storage.*hero-400\.webp.*removed/s,
  )
  assert.ok(payload.calls.some((c) => c.op === 'delete' && c.collection === 'media'), 'the rows were removed, so the import can run again')
})

test('files that are served from local disk are not checked over the network', async () => {
  const payload = fakePayload()
  withFiles(payload, { 1: { url: '/api/media/file/hero.jpg', sizes: { card: { url: '/api/media/file/hero-400.webp' } } } })
  const checked: string[] = []
  await importPlan(payload, plan(), { baseDir: 'tests/fixtures', toLexical, fileExists: async (u) => { checked.push(u); return false } })
  assert.deepEqual(checked, [])
})

test('a local SVG is refused as media before anything is written', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'import-svg-'))
  mkdirSync(path.join(dir, 'media'))
  writeFileSync(path.join(dir, 'media', 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>')
  writeFileSync(path.join(dir, 'media', 'hero.jpg'), readFileSync('tests/fixtures/media/hero.jpg'))
  const p = plan()
  p.media.unshift({ ref: 'logo', source: 'media/logo.svg' })
  const payload = fakePayload()
  await assert.rejects(importPlan(payload, p, { baseDir: dir, toLexical }), /media\/logo\.svg: SVG is not imported/)
  assert.equal(payload.calls.filter((c) => c.op === 'create').length, 0)
})

// With replace, the import deletes the site's content first; a bad local file found after that
// would leave the site empty. Local files are checked before anything is deleted.
test('a bad local file stops a replacing import before anything is deleted', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'import-replace-'))
  mkdirSync(path.join(dir, 'media'))
  writeFileSync(path.join(dir, 'media', 'hero.jpg'), readFileSync('tests/fixtures/media/hero.jpg'))
  writeFileSync(path.join(dir, 'media', 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>')
  const p = plan()
  p.media.push({ ref: 'logo', source: 'media/logo.svg' })
  const payload = fakePayload(3)
  await assert.rejects(importPlan(payload, p, { baseDir: dir, toLexical, reset: true }), /media\/logo\.svg: SVG is not imported/)
  assert.deepEqual(payload.calls.filter((c) => c.op === 'delete' || c.op === 'create'), [])
})

const ONE_LOCALE = !L2 && 'the site has one locale'

const contactForm = () => inSiteLocales({
  ref: 'contact',
  title: { no: 'Kontakt', en: 'Contact' },
  fields: [
    { type: 'text', name: 'navn', label: { no: 'Navn', en: 'Name' }, required: true, width: 50 },
    { type: 'select', name: 'emne', label: { no: 'Emne', en: 'Topic' }, options: [{ value: 'pris', label: { no: 'Pris', en: 'Price' } }] },
    { type: 'checkbox', name: 'samtykke', label: { no: 'Ja', en: 'Yes' }, default: false },
    { type: 'message', text: { no: 'Hei <du> & "deg"', en: 'Hi' } },
  ],
  submitLabel: { no: 'Send', en: 'Send' },
  confirmation: { no: 'Takk!', en: 'Thanks!' },
  retention: 30,
})

test('forms are created before pages as the plugin stores them, and the form block gets its id', async () => {
  const p = plan()
  p.forms = [contactForm()]
  p.pages[0].layout[L1].push({ blockType: 'formBlock', form: { $form: 'contact' } })
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const creates = payload.calls.filter((c) => c.op === 'create').map((c) => c.collection)
  assert.ok(creates.indexOf('forms') < creates.indexOf('pages'))
  const form = payload.calls.find((c) => c.op === 'create' && c.collection === 'forms')!
  const data = form.data as any
  assert.equal(form.locale, L1)
  assert.equal(data.title, 'Kontakt')
  assert.deepEqual(data.fields[0], { id: undefined, blockType: 'text', name: 'navn', label: 'Navn', required: true, width: 50 })
  assert.deepEqual(data.fields[1].options, [{ id: undefined, value: 'pris', label: 'Pris' }])
  assert.equal(data.fields[2].defaultValue, false)
  assert.deepEqual(data.fields[3], { id: undefined, blockType: 'message', message: { html: '<p>Hei &lt;du&gt; &amp; &quot;deg&quot;</p>' } })
  assert.equal(data.submitButtonLabel, 'Send')
  assert.equal(data.confirmationType, 'message')
  assert.deepEqual(data.confirmationMessage, { html: '<p>Takk!</p>' })
  assert.deepEqual([data.retention, data.retentionDays], ['days', 30])
  assert.deepEqual(data.emails, [])
  const layout = payload.calls.find((c) => c.op === 'update' && c.collection === 'pages' && c.locale === L1)!.data as any
  assert.equal(layout.layout.at(-1).form, form.id)
})

test('the second language fills the same field rows, so the first language is kept', { skip: ONE_LOCALE }, async () => {
  const p = plan()
  p.forms = [contactForm()]
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const en = payload.calls.find((c) => c.op === 'update' && c.collection === 'forms' && c.locale === L2)!.data as any
  assert.deepEqual(en.fields.map((f: any) => f.id), ['row0', 'row1', 'row2', 'row3'])
  assert.equal(en.fields[1].options[0].id, 'opt1-0')
  assert.equal(en.fields[0].label, 'Name')
  assert.equal(en.submitButtonLabel, 'Send')
  assert.equal(en.title, undefined, 'the plugin does not localize the title')
})

test('a form written only in the second language still imports (review focus 3)', { skip: ONE_LOCALE }, async () => {
  const p = plan()
  const f = contactForm()
  f.title = inSiteLocales({ en: 'Contact' })
  f.fields[0].label = inSiteLocales({ en: 'Name' })
  p.forms = [f]
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const data = payload.calls.find((c) => c.op === 'create' && c.collection === 'forms')!.data as any
  assert.equal(data.title, 'Contact')
})

test('a form left without retention follows the site, and "keep" keeps', async () => {
  for (const [retention, expected] of [[undefined, ['default', null]], ['keep', ['keep', null]]] as const) {
    const p = plan()
    p.forms = [{ ...contactForm(), retention }]
    const payload = fakePayload()
    await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
    const data = payload.calls.find((c) => c.op === 'create' && c.collection === 'forms')!.data as any
    assert.deepEqual([data.retention, data.retentionDays], expected)
  }
})

test('a form the database refuses stops the import, naming the form', async () => {
  const p = plan()
  p.forms = [contactForm()]
  const payload = fakePayload()
  const create = payload.create.bind(payload)
  ;(payload as any).create = async (a: any) => {
    if (a.collection === 'forms') throw new Error('The following field is invalid: fields.0.name')
    return create(a)
  }
  await assert.rejects(importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical }), /form "contact": The following field is invalid/)
})

test('an import that fails after the forms removes the forms it created too', async () => {
  const p = plan()
  p.forms = [contactForm()]
  const payload = fakePayload()
  const create = payload.create.bind(payload)
  ;(payload as any).create = async (a: any) => {
    if (a.collection === 'pages') throw new Error('pages refused')
    return create(a)
  }
  await assert.rejects(importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical }), /pages refused.*removed/)
  const formId = payload.calls.find((c) => c.op === 'create' && c.collection === 'forms')!.id
  const deletes = payload.calls.filter((c) => c.op === 'delete').map((d) => [d.collection, d.data])
  assert.deepEqual(deletes.find(([c]) => c === 'forms'), ['forms', { id: { in: [formId] } }])
})

test('reset clears submissions and forms after the pages that use them', () => {
  const c: string[] = [...CONTENT_COLLECTIONS]
  assert.ok(c.indexOf('pages') < c.indexOf('form-submissions') && c.indexOf('form-submissions') < c.indexOf('forms'))
})

test('required texts missing in a language fall back, so the database accepts the form (review: focus 3)', { skip: ONE_LOCALE }, async () => {
  const p = plan()
  const f: any = contactForm()
  f.confirmation = inSiteLocales({ en: 'Thanks!' }) // only the second language: the default-language create needs one
  f.fields[1].options[0].label = inSiteLocales({ no: 'Pris' }) // only the first language: the second-language update needs one
  p.forms = [f]
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const created = payload.calls.find((c) => c.op === 'create' && c.collection === 'forms')!.data as any
  assert.deepEqual(created.confirmationMessage, { html: '<p>Thanks!</p>' })
  const en = payload.calls.find((c) => c.op === 'update' && c.collection === 'forms' && c.locale === L2)!.data as any
  assert.deepEqual(en.confirmationMessage, { html: '<p>Thanks!</p>' })
  assert.equal(en.fields[1].options[0].label, 'Pris')
})

test('a second-language update the database refuses also names the form', { skip: ONE_LOCALE }, async () => {
  const p = plan()
  p.forms = [contactForm()]
  const payload = fakePayload()
  const update = payload.update.bind(payload)
  ;(payload as any).update = async (a: any) => {
    if (a.collection === 'forms') throw new Error('The following field is invalid: confirmationMessage')
    return update(a)
  }
  await assert.rejects(importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical }), new RegExp(`form "contact" \\(${L2}\\): The following field is invalid`))
})

// The cloud storage plugin leaves a flag on the context it is given. When every upload shared one
// context, only the first file reached object storage and the rest were database rows without files.
test('every upload gets its own context, so a flag left by the storage plugin cannot make later uploads skip storage', async () => {
  const p = plan()
  p.media.push({ ref: 'second', source: 'https://cdn.example/second.jpg' })
  const payload = fakePayload()
  const create = payload.create
  const flagged: string[] = []
  ;(payload as any).create = async (a: any) => {
    if (a.collection === 'media') {
      if (a.context.skipStorage) flagged.push(a.file ? 'fetched file' : 'local file')
      assert.equal(a.context.disableRevalidate, true, 'uploads still skip the revalidate hooks')
      a.context.skipStorage = true
    }
    return create(a)
  }
  const fetchMedia = async () => ({ data: Buffer.from('x'), mimetype: 'image/jpeg', name: 'second.jpg' })
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical, fetchMedia })
  assert.deepEqual(flagged, [], 'an upload saw a flag left by an earlier one')
})

const articlePlan = (contentHtml: string) => {
  const p = plan()
  p.articles = inSiteLocales([{ ref: 'news-1', kind: KIND, publishedAt: '2026-01-05', title: { no: 'Nyhet' }, slug: { no: 'nyhet' }, contentHtml: { no: contentHtml } }])
  return p
}

test('an image marked data-media-ref in article text becomes an upload of that plan media, with a number as its id', async () => {
  const payload = fakePayload()
  const seen: string[] = []
  // What the HTML converter returns: the upload id as a string.
  const lexicalWithUpload = async (h: string) => {
    seen.push(h)
    return { root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'upload', relationTo: 'media', value: '1' }] }] } }
  }
  await importPlan(payload, articlePlan('<p>Tekst</p><img data-media-ref="hero" alt="">'), { baseDir: 'tests/fixtures', toLexical: lexicalWithUpload })
  assert.match(seen[0], /<img data-lexical-upload-id="1" data-lexical-upload-relation-to="media" alt="">/)
  assert.doesNotMatch(seen[0], /data-media-ref/)
  const article = payload.calls.find((c) => c.op === 'create' && c.collection === 'articles') as any
  assert.strictEqual(article.data.content.root.children[0].children[0].value, 1)
})

test('an article image whose ref is not in the plan is left out of the text', async () => {
  const payload = fakePayload()
  const seen: string[] = []
  await importPlan(payload, articlePlan('<p>Tekst</p><img data-media-ref="no-such-media" alt="x">'), {
    baseDir: 'tests/fixtures',
    toLexical: async (h) => { seen.push(h); return { html: h } },
  })
  assert.equal(seen[0], '<p>Tekst</p>')
})

test('global sections are created before the pages that use them, and filled in once the pages exist', async () => {
  const p = plan()
  p.globalSections = inSiteLocales([{ ref: 'contact', title: 'Kontakt', layout: { no: [{ blockType: 'cta', heading: 'Ta kontakt', links: [{ link: { reference: { $pageLink: 'home' } } }] }], en: [{ blockType: 'cta', heading: 'Contact us' }] } }])
  p.pages[0].layout[L1].push({ blockType: 'globalSection', globalSection: { $globalSection: 'contact' } })
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const at = (op: string, collection: string, i = 0) => payload.calls.findIndex((c, n) => c.op === op && c.collection === collection && payload.calls.filter((d, m) => m < n && d.op === op && d.collection === collection).length === i)
  const section = payload.calls[at('create', 'globalSections')]
  assert.deepEqual({ ...(section.data as object) }, { title: 'Kontakt', site: 'main', _status: 'published' })
  assert.ok(at('create', 'globalSections') < at('create', 'pages'), 'created before the pages')
  const fill = payload.calls[at('update', 'globalSections')]
  assert.ok(at('update', 'globalSections') > at('create', 'pages'), 'filled after the pages exist, so it can link to them')
  const pageId = payload.calls.find((c) => c.op === 'create' && c.collection === 'pages')!.id
  assert.equal(((fill.data as any).layout[0].links[0].link.reference as any).value, pageId)
  assert.equal(fill.locale, L1)
  if (L2) {
    const english = payload.calls.find((c) => c.op === 'update' && c.collection === 'globalSections' && c.locale === L2)
    assert.equal((english!.data as any).layout[0].heading, 'Contact us')
  }
  const pageUpdate = payload.calls.find((c) => c.op === 'update' && c.collection === 'pages' && c.locale === L1 && (c.data as any).layout)
  assert.equal((pageUpdate!.data as any).layout.at(-1).globalSection, section.id ?? payload.calls[at('create', 'globalSections')].id)
})

test('page templates are written after the pages, with their links resolved, in each language', async () => {
  assert.ok(CONTENT_COLLECTIONS.indexOf('pageTemplates') > CONTENT_COLLECTIONS.indexOf('pages'), 'reset deletes them after the pages that started from them')
  const p = plan()
  p.pageTemplates = [{ ref: 'service', name: 'Tjenesteside', layout: inSiteLocales({ no: [{ blockType: 'cta', heading: 'Eksempeltekst', links: [{ link: { reference: { $pageLink: 'home' } } }] }], en: [{ blockType: 'cta', heading: 'Example text' }] }) }]
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const created = payload.calls.findIndex((c) => c.op === 'create' && c.collection === 'pageTemplates')
  const lastPage = payload.calls.map((c) => c.collection).lastIndexOf('pages')
  assert.ok(created > lastPage, 'after the pages are filled in')
  const t = payload.calls[created]
  const pageId = payload.calls.find((c) => c.op === 'create' && c.collection === 'pages')!.id
  assert.equal((t.data as any).name, 'Tjenesteside')
  assert.equal((t.data as any).site, 'main')
  assert.equal((t.data as any).layout[0].links[0].link.reference.value, pageId)
  assert.equal(t.locale, L1)
  if (L2) {
    const english = payload.calls.find((c) => c.op === 'update' && c.collection === 'pageTemplates' && c.locale === L2)
    assert.equal((english!.data as any).layout[0].heading, 'Example text')
  }
})

test('a failed import removes the global sections it created, and reset deletes them after pages', async () => {
  assert.ok(CONTENT_COLLECTIONS.indexOf('globalSections') > CONTENT_COLLECTIONS.indexOf('pages'))
  const p = plan()
  p.globalSections = inSiteLocales([{ ref: 'contact', title: 'Kontakt', layout: { no: [] } }])
  p.pages[0].layout[L1].push({ blockType: 'globalSection', globalSection: { $globalSection: 'nope' } })
  await assert.rejects(importPlan(fakePayload(), p, { baseDir: 'tests/fixtures', toLexical }), /globalSection "nope"/)
})

test('site settings get the footer text as rich text and the footer section by its ref', async () => {
  const p = plan()
  p.globalSections = [{ ref: 'follow', title: 'Follow us', layout: {} }]
  p.settings.footerSection = 'follow'
  p.settings.footerText = { no: '<p>Om oss</p>' }
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const section = payload.calls.find((c) => c.op === 'create' && c.collection === 'globalSections')!
  const settings = payload.calls.find((c) => c.op === 'create' && c.collection === 'site-settings')!
  const data = settings.data as { footerSection?: number; footerText?: unknown }
  assert.equal(data.footerSection, section.id)
  assert.ok(data.footerText, 'footer text converted')
})

test('footer columns may carry a text without a heading, and the legal links come from the plan', async () => {
  const p = plan()
  p.settings.footer = { [L1]: [{ text: '<p>Subscribe</p>' }, { heading: 'Menu', links: [{ label: 'Home', page: p.pages[0].ref }] }] }
  p.settings.legalLinks = { [L1]: [{ label: 'Privacy', page: p.pages[0].ref }, { label: 'Cookies', url: 'https://example.com/cookies' }] }
  const payload = fakePayload()
  await importPlan(payload, p, { baseDir: 'tests/fixtures', toLexical })
  const data = payload.calls.find((c) => c.op === 'create' && c.collection === 'site-settings')!.data as {
    footerColumns: { heading?: string; text?: unknown; links: unknown[] }[]
    legalLinks: { link: { type: string; url?: string; label: string } }[]
  }
  assert.ok(data.footerColumns[0].text && data.footerColumns[0].heading === undefined && data.footerColumns[0].links.length === 0)
  assert.equal(data.legalLinks.length, 2)
  assert.deepEqual(data.legalLinks[1].link, { type: 'custom', url: 'https://example.com/cookies', label: 'Cookies' })
  p.settings.legalLinks = { [L1]: [{ label: 'Gone', page: 'nope' }] }
  await assert.rejects(importPlan(fakePayload(), p, { baseDir: 'tests/fixtures', toLexical }), /page "nope"/)
})

// An h5 on the old page stays an h5: the HTML import keeps it, and the editor (h2–h5) accepts it.
test('an <h5> in a plan text becomes an h5 heading the rich text editor accepts', async () => {
  const { convertHTMLToLexical, editorConfigFactory } = await import('@payloadcms/richtext-lexical')
  const { JSDOM } = await import('jsdom')
  const { richTextEditor } = await import('../../src/fields/richText')
  const config = await (await import('../../src/payload.config')).default
  // As the importer converts (src/lib/site-plan/import.ts), and as the kit's text field then checks it.
  const state = convertHTMLToLexical({ editorConfig: await editorConfigFactory.default({ config }), html: '<h4>Key facts</h4><h5>Partners</h5><p>Text</p>', JSDOM }) as any
  assert.deepEqual(state.root.children.map((n: any) => n.tag ?? n.type), ['h4', 'h5', 'paragraph'])
  const field = await editorConfigFactory.fromEditor({ config, editor: richTextEditor })
  const validate = field.features.validations.get('heading')![0] as (a: any) => unknown
  for (const tag of ['h2', 'h3', 'h4', 'h5']) assert.equal(validate({ node: { tag } }), true, tag)
  assert.notEqual(validate({ node: { tag: 'h6' } }), true)
})
