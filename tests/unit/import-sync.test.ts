/* eslint-disable @typescript-eslint/no-explicit-any -- the tests read untyped fake-Payload data */
import assert from 'node:assert/strict'
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import type { Payload } from 'payload'

import { importPlan } from '../../src/lib/site-plan/import'
import { RECORDS } from '../../src/lib/site-plan/records'
import { minimalPlan } from '../helpers/site'

// A sync import («Oppdater innhold») compares each plan item with what the last import wrote and
// only writes what differs, so an unchanged image is never uploaded again. The plan still wins:
// what was changed or made in the admin is put back or removed. Form submissions are kept.

type Doc = Record<string, any> & { id: number; updatedAt: string }
type Call = { op: string; collection: string; id?: number; ids?: number[]; data?: any; filePath?: string; overwriteExistingFiles?: boolean }

/** A Payload that keeps its documents, so a second import sees what the first one wrote. */
function fakePayload() {
  const db = new Map<string, Map<number, Doc>>()
  const calls: Call[] = []
  let id = 0
  let clock = Date.parse('2026-12-01T00:00:00.000Z')
  const stamp = () => new Date((clock += 1000)).toISOString()
  const coll = (c: string) => db.get(c) ?? db.set(c, new Map()).get(c)!
  const matches = (d: Doc, where: any) => (where?.id?.in ? where.id.in.includes(d.id) : true)
  const rows = (data: any) => (data?.fields ? { fields: data.fields.map((f: any, i: number) => ({ ...f, id: `row${i}` })) } : {})
  const payload = {
    calls,
    db,
    count: async ({ collection }: { collection: string }) => ({ totalDocs: coll(collection).size }),
    find: async ({ collection, where }: { collection: string; where?: any }) => ({ docs: [...coll(collection).values()].filter((d) => matches(d, where)) }),
    findByID: async ({ collection, id }: { collection: string; id: number }) => {
      const d = coll(collection).get(id)
      if (!d) throw new Error('Not Found')
      return d
    },
    create: async (a: { collection: string; data: any; filePath?: string }) => {
      const doc = { ...a.data, ...rows(a.data), id: ++id, updatedAt: stamp() }
      coll(a.collection).set(doc.id, doc)
      calls.push({ op: 'create', collection: a.collection, id: doc.id, data: a.data, filePath: a.filePath })
      return doc
    },
    update: async (a: { collection: string; id: number; data: any; filePath?: string; overwriteExistingFiles?: boolean }) => {
      const doc = coll(a.collection).get(a.id)
      if (!doc) throw new Error('Not Found')
      Object.assign(doc, a.data, rows(a.data), { updatedAt: stamp() })
      calls.push({ op: 'update', collection: a.collection, id: a.id, data: a.data, filePath: a.filePath, overwriteExistingFiles: a.overwriteExistingFiles })
      return doc
    },
    delete: async ({ collection, where }: { collection: string; where?: any }) => {
      const docs = [...coll(collection).values()].filter((d) => matches(d, where))
      for (const d of docs) coll(collection).delete(d.id)
      calls.push({ op: 'delete', collection, ids: docs.map((d) => d.id) })
      return { docs, errors: [] }
    },
    config: {},
  }
  return payload as unknown as Payload & { calls: Call[]; db: typeof db }
}

const toLexical = async (h: string) => ({ html: h })
const opts = (extra: Record<string, unknown> = {}) => ({ baseDir: 'tests/fixtures', toLexical, ...extra })
const contentWrites = (calls: Call[]) => calls.filter((c) => c.collection !== RECORDS)

/** The minimal plan with a second page, so a change can touch one page and not the other. */
function twoPages() {
  const p = minimalPlan()
  const about = structuredClone(p.pages[0]) as any
  about.ref = 'about'
  about.isHome = false
  about.title = Object.fromEntries(Object.keys(about.title).map((l) => [l, 'About']))
  about.slug = Object.fromEntries(Object.keys(about.title).map((l) => [l, 'about']))
  p.pages.push(about)
  return p
}
const docsOf = (payload: ReturnType<typeof fakePayload>, c: string) => [...(payload.db.get(c)?.values() ?? [])]

test('a sync right after an import writes nothing, and says everything was unchanged', async () => {
  const payload = fakePayload()
  const plan = twoPages()
  await importPlan(payload, plan, opts())
  assert.equal(docsOf(payload, RECORDS).length, 4, 'one record per media, page and the settings')
  payload.calls.length = 0
  const r = await importPlan(payload, plan, opts({ sync: true }))
  assert.deepEqual(contentWrites(payload.calls), [])
  assert.deepEqual(r.changes, { written: 0, unchanged: 4, deleted: 0 })
})

test('a changed page is updated in place; the other page and the image are left alone', async () => {
  const payload = fakePayload()
  const plan = twoPages()
  await importPlan(payload, plan, opts())
  const aboutId = docsOf(payload, 'pages').find((d) => d.slug === 'about')!.id
  payload.calls.length = 0
  const next = structuredClone(plan) as any
  for (const l of Object.keys(next.pages[1].layout)) next.pages[1].layout[l][0].heading = 'Changed'
  const r = await importPlan(payload, next, opts({ sync: true }))
  const writes = contentWrites(payload.calls)
  assert.ok(writes.length > 0 && writes.every((c) => c.op === 'update' && c.collection === 'pages' && c.id === aboutId), JSON.stringify(writes))
  assert.deepEqual(r.changes, { written: 1, unchanged: 3, deleted: 0 })
})

test('new alt text updates the image without uploading it; a new file is uploaded over the old one', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'sync-'))
  mkdirSync(path.join(dir, 'media'))
  copyFileSync('tests/fixtures/media/hero.jpg', path.join(dir, 'media/hero.jpg'))
  const payload = fakePayload()
  const plan = minimalPlan() as any
  await importPlan(payload, plan, opts({ baseDir: dir }))
  const heroId = docsOf(payload, 'media')[0].id

  payload.calls.length = 0
  for (const l of Object.keys(plan.media[0].alt)) plan.media[0].alt[l] = 'A fjord at dawn'
  await importPlan(payload, plan, opts({ baseDir: dir, sync: true }))
  const altOnly = contentWrites(payload.calls)
  assert.ok(altOnly.length > 0 && altOnly.every((c) => c.op === 'update' && c.collection === 'media' && c.id === heroId && !c.filePath), JSON.stringify(altOnly))

  payload.calls.length = 0
  appendFileSync(path.join(dir, 'media/hero.jpg'), Buffer.from([0]))
  await importPlan(payload, plan, opts({ baseDir: dir, sync: true }))
  const upload = contentWrites(payload.calls).find((c) => c.filePath)
  assert.equal(upload?.op, 'update')
  assert.equal(upload?.id, heroId)
  assert.equal(upload?.overwriteExistingFiles, true)
})

test('a new file whose name another image already has is uploaded under a free name', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'sync-'))
  mkdirSync(path.join(dir, 'media'))
  copyFileSync('tests/fixtures/media/hero.jpg', path.join(dir, 'media/hero.jpg'))
  const payload = fakePayload()
  const plan = minimalPlan() as any
  await importPlan(payload, plan, opts({ baseDir: dir }))
  const heroId = docsOf(payload, 'media')[0].id

  // Payload refuses to overwrite in place when another document holds the file's name.
  const update = payload.update.bind(payload)
  ;(payload as any).update = async (a: any) => {
    if (a.filePath && a.overwriteExistingFiles) throw Object.assign(new Error('The following field is invalid: filename'), { data: { errors: [{ path: 'filename' }] } })
    return update(a)
  }
  payload.calls.length = 0
  appendFileSync(path.join(dir, 'media/hero.jpg'), Buffer.from([0]))
  await importPlan(payload, plan, opts({ baseDir: dir, sync: true }))
  const uploads = contentWrites(payload.calls).filter((c) => c.filePath)
  assert.deepEqual(uploads.map((c) => [c.op, c.id, c.overwriteExistingFiles]), [['update', heroId, false]])

  // Any other refusal still stops the import.
  ;(payload as any).update = async () => {
    throw Object.assign(new Error('The following field is invalid: alt'), { data: { errors: [{ path: 'alt' }] } })
  }
  appendFileSync(path.join(dir, 'media/hero.jpg'), Buffer.from([0]))
  await assert.rejects(importPlan(payload, plan, opts({ baseDir: dir, sync: true })), /alt/)
})

test('what left the plan and what was made in the admin is deleted; form submissions are kept', async () => {
  const payload = fakePayload()
  await importPlan(payload, twoPages(), opts())
  const extra = await payload.create({ collection: 'pages', data: { title: 'Made in the admin' } } as never)
  const submission = await payload.create({ collection: 'form-submissions', data: { form: 1 } } as never)
  const r = await importPlan(payload, minimalPlan(), opts({ sync: true }))
  const pages = docsOf(payload, 'pages')
  assert.deepEqual(pages.map((d) => d.isHome), [true])
  assert.ok(!pages.some((d) => d.id === extra.id))
  assert.ok(docsOf(payload, 'form-submissions').some((d) => d.id === submission.id))
  assert.ok(!docsOf(payload, RECORDS).some((d) => d.ref === 'about'))
  assert.equal(r.changes?.deleted, 2)
})

test('a page edited in the admin since the import gets the plan\'s version back', async () => {
  const payload = fakePayload()
  const plan = twoPages()
  await importPlan(payload, plan, opts())
  const about = docsOf(payload, 'pages').find((d) => d.slug === 'about')!
  await payload.update({ collection: 'pages', id: about.id, data: { layout: [] } } as never)
  payload.calls.length = 0
  await importPlan(payload, plan, opts({ sync: true }))
  assert.ok(contentWrites(payload.calls).some((c) => c.op === 'update' && c.collection === 'pages' && c.id === about.id && c.data.layout?.length))
})

test('a plan page deleted in the admin comes back, and what links to it gets its new id', async () => {
  const payload = fakePayload()
  const plan = twoPages()
  await importPlan(payload, plan, opts())
  const home = docsOf(payload, 'pages').find((d) => d.isHome)!
  await payload.delete({ collection: 'pages', where: { id: { in: [home.id] } } } as never)
  await importPlan(payload, plan, opts({ sync: true }))
  const newHome = docsOf(payload, 'pages').find((d) => d.isHome)!
  assert.notEqual(newHome.id, home.id)
  const settings = docsOf(payload, 'site-settings')[0]
  assert.equal(settings.nav[0].link.reference.value, newHome.id)
})

test('replace clears the records with the content and writes them again', async () => {
  const payload = fakePayload()
  const plan = twoPages()
  await importPlan(payload, plan, opts())
  await importPlan(payload, plan, opts({ reset: true }))
  assert.equal(docsOf(payload, RECORDS).length, 4)
  payload.calls.length = 0
  await importPlan(payload, plan, opts({ sync: true }))
  assert.deepEqual(contentWrites(payload.calls), [])
})

test('a sync that fails part-way keeps what it finished and deletes nothing, so it can run again', async () => {
  const payload = fakePayload()
  const plan = twoPages()
  await importPlan(payload, plan, opts())
  const next = structuredClone(plan) as any
  for (const p of next.pages) for (const l of Object.keys(p.layout)) p.layout[l][0].heading = 'Changed'
  const update = payload.update.bind(payload)
  let pageUpdates = 0
  ;(payload as any).update = async (a: any) => {
    if (a.collection === 'pages' && a.data.layout && ++pageUpdates === 2) throw new Error('database went away')
    return update(a)
  }
  payload.calls.length = 0
  await assert.rejects(importPlan(payload, next, opts({ sync: true })), /database went away.*run again/)
  assert.ok(!payload.calls.some((c) => c.op === 'delete'))
})

test('a form with submissions is never deleted; one titled like a plan form becomes that form', async () => {
  const payload = fakePayload()
  const plan = minimalPlan() as any
  const locales = Object.keys(plan.pages[0].title)
  const text = (s: string) => Object.fromEntries(locales.map((l) => [l, s]))
  plan.forms = [{ ref: 'newsletter', title: text('Newsletter'), fields: [{ type: 'email', name: 'email', label: text('Email'), required: true }], confirmation: text('Thanks') }]
  await importPlan(payload, plan, opts())
  // As after an import that kept no records (older kit): every document is unrecorded.
  payload.db.get(RECORDS)!.clear()
  const newsletter = docsOf(payload, 'forms')[0]
  const other = await payload.create({ collection: 'forms', data: { title: 'Made in the admin' } } as never)
  const unused = await payload.create({ collection: 'forms', data: { title: 'Nobody used it' } } as never)
  await payload.create({ collection: 'form-submissions', data: { form: newsletter.id } } as never)
  await payload.create({ collection: 'form-submissions', data: { form: other.id } } as never)
  await importPlan(payload, plan, opts({ sync: true }))
  const forms = docsOf(payload, 'forms').map((f) => f.id)
  assert.ok(forms.includes(newsletter.id), 'the plan form with submissions is kept and updated in place')
  assert.ok(forms.includes(other.id), 'a form made in the admin with submissions is kept')
  assert.ok(!forms.includes(unused.id), 'a form made in the admin without submissions is deleted')
  assert.equal(forms.length, 2, 'no second newsletter form')
  assert.equal(docsOf(payload, RECORDS).find((r) => r.target === 'forms')?.doc, newsletter.id)
})

test('a page\'s link back to its parent comes from the plan, and changing it is a change', async () => {
  const payload = fakePayload()
  const plan = twoPages() as any
  plan.pages[1].backLink = true
  await importPlan(payload, plan, opts())
  assert.equal(docsOf(payload, 'pages').find((d) => d.slug === 'about')!.backLink, true)
  plan.pages[1].backLink = false
  const r = await importPlan(payload, plan, opts({ sync: true }))
  assert.equal(docsOf(payload, 'pages').find((d) => d.slug === 'about')!.backLink, false)
  assert.equal(r.changes?.written, 1)
})

test('a page\'s text in the title band comes from the plan, and changing it is a change', async () => {
  const payload = fakePayload()
  const plan = twoPages() as any
  const band = (text: string) => Object.fromEntries(Object.keys(plan.pages[1].title).map((l) => [l, text]))
  plan.pages[1].bandTitle = band('Impact and SDGs')
  await importPlan(payload, plan, opts())
  assert.equal(docsOf(payload, 'pages').find((d) => d.slug === 'about')!.bandTitle, 'Impact and SDGs')
  plan.pages[1].bandTitle = band('Our Impact')
  const r = await importPlan(payload, plan, opts({ sync: true }))
  assert.equal(docsOf(payload, 'pages').find((d) => d.slug === 'about')!.bandTitle, 'Our Impact')
  assert.equal(r.changes?.written, 1)
})
