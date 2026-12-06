/**
 * Writes a validated site plan into Payload. Used by `pnpm kit:import` (local database) and by
 * the seed route on a fresh deploy (seed/site-plan.json).
 *
 * A sync (`sync: true`, «Oppdater innhold») compares each plan item with what the last import wrote
 * (records.ts) and writes only what differs, so unchanged images are not uploaded again. The plan
 * still wins: documents changed in the admin get the plan's version back, and documents the import
 * did not write are deleted. Form submissions are kept.
 */
import { createHash } from 'node:crypto'
import path from 'node:path'

import type { Payload } from 'payload'

import { DEFAULT_LOCALE, DEFAULT_SITE, isSiteKey, LOCALES, SITE_CONFIG } from '../sites'
import { guideUpdate, type DesignGuideData } from '../design-guide/types'
import { retentionFromPlan } from '../forms/retention'
import { fetchMedia as defaultFetchMedia } from './fetch-media'
import { formData, hasLocale, type FormRow } from './forms'
import { localFileProblem, resolveLocalFile } from './local-file'
import { fileFingerprint, planRecords, RECORDS, type Decision } from './records'
import { documentLinks, findMissingRefs, localeData, markDocumentLinks, orderPages, resolveValue } from './refs'
import { missingStoredFiles } from './stored-files'
import type { SitePlan } from './types'

export const CONTENT_COLLECTIONS = ['redirects', 'articles', 'pages', 'globalSections', 'pageTemplates', 'form-submissions', 'forms', 'people', 'documents', 'media', 'site-settings'] as const

/** What the plan writes: everything but the form submissions visitors sent, which a sync keeps. */
const PLAN_COLLECTIONS = CONTENT_COLLECTIONS.filter((c) => c !== 'form-submissions')

export type ImportOptions = {
  /** Folder that relative media and document paths are resolved against. */
  baseDir: string
  /** Delete existing content first. Without it (or sync), a database that has content is refused. */
  reset?: boolean
  /** Write only what changed since the last import; see the top of this file. */
  sync?: boolean
  fetchMedia?: (url: string) => Promise<{ data: Buffer; mimetype: string; name: string }>
  toLexical?: (html: string) => Promise<unknown>
  onProgress?: (done: number, total: number) => void
  /** Whether a stored file answers; the default asks over HTTP. The import checks every file it stored. */
  fileExists?: (url: string) => Promise<boolean>
}
export type ImportResult = {
  media: number
  pages: number
  articles: number
  /** Plan items written, plan items left as they were, and documents deleted. */
  changes?: { written: number; unchanged: number; deleted: number }
}

/** The HTML converter writes upload ids as strings; the database wants numbers. */
function numberUploadIds(node: unknown): void {
  if (!node || typeof node !== 'object') return
  const n = node as { type?: string; value?: unknown; children?: unknown[]; root?: unknown }
  if (n.type === 'upload' && typeof n.value === 'string' && /^\d+$/.test(n.value)) n.value = Number(n.value)
  if (n.root) numberUploadIds(n.root)
  for (const c of n.children ?? []) numberUploadIds(c)
}

/** <figure data-video="address"> in plan HTML: a video in the text (TextVideo in fields/richText.ts). */
const VIDEO = /<figure\b[^>]*?\bdata-video="([^"]+)"[^>]*>\s*<\/figure>/g
const VIDEO_MARK = /^kit-video-(\d+)$/

/**
 * Puts each video where the HTML converter left its mark: a paragraph holding only «kit-video-N».
 * The block id comes from the address, so importing again finds the text unchanged.
 */
export function placeVideos(node: unknown, urls: string[]): void {
  if (!node || typeof node !== 'object') return
  const n = node as { root?: unknown; children?: unknown[] }
  if (n.root) placeVideos(n.root, urls)
  if (!Array.isArray(n.children)) return
  n.children = n.children.map((c) => {
    const p = c as { type?: string; children?: { text?: string }[] }
    const i = p.type === 'paragraph' && p.children?.length === 1 ? VIDEO_MARK.exec(p.children[0].text?.trim() ?? '')?.[1] : undefined
    const url = i === undefined ? undefined : urls[Number(i)]
    if (!url) {
      placeVideos(c, urls)
      return c
    }
    const id = createHash('sha1').update(`${i}:${url}`).digest('hex').slice(0, 24)
    return { type: 'block', version: 2, format: '', fields: { id, blockName: '', blockType: 'textVideo', url } }
  })
}

async function lexicalConverter(payload: Payload) {
  const { convertHTMLToLexical, editorConfigFactory } = await import('@payloadcms/richtext-lexical')
  const { JSDOM } = await import('jsdom')
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  return async (h: string): Promise<unknown> => convertHTMLToLexical({ editorConfig, html: h, JSDOM })
}

/** Ids of the forms that visitors have sent something with. */
async function formsWithSubmissions(payload: Payload): Promise<Set<number>> {
  const res = await payload.find({ collection: 'form-submissions', pagination: false, depth: 0, select: { form: true } as never })
  return new Set((res.docs as { form?: number | { id: number } }[]).map((d) => (typeof d.form === 'object' ? d.form?.id : d.form)).filter((id): id is number => typeof id === 'number'))
}

/** On an update, a field the plan no longer has is cleared rather than kept. */
const cleared = (data: object) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === undefined ? null : v]))

/** Payload's refusal of a file name that another document of the collection already has. */
function filenameTaken(e: unknown): boolean {
  const errors = (e as { data?: { errors?: { path?: string }[] } } | null)?.data?.errors
  return Array.isArray(errors) && errors.some((x) => x.path === 'filename')
}

export async function importPlan(payload: Payload, plan: SitePlan, opts: ImportOptions): Promise<ImportResult> {
  // Checked before anything is written.
  const missing = findMissingRefs(plan)
  if (missing.length) throw new Error(`Missing refs: ${missing.join(', ')}`)
  const site = plan.site && isSiteKey(plan.site) ? plan.site : DEFAULT_SITE
  const baseDir = path.resolve(opts.baseDir)
  const fetchMedia = opts.fetchMedia ?? defaultFetchMedia
  const ctx = { disableRevalidate: true }
  const others = LOCALES.filter((l) => l !== DEFAULT_LOCALE)

  // Local files are checked before anything is deleted, so a bad one never leaves a replaced site empty.
  const localFiles = new Map<string, string>()
  for (const [collection, list] of [['media', plan.media], ['documents', plan.documents ?? []]] as const) {
    for (const { source } of list) {
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(source)) continue
      const filePath = await resolveLocalFile(baseDir, source)
      const problem = await localFileProblem(collection, filePath, source)
      if (problem) throw new Error(problem)
      localFiles.set(source, filePath)
    }
  }

  // Any content counts: a run that failed half-way leaves media without pages, and must not be duplicated.
  let existing = 0
  for (const c of CONTENT_COLLECTIONS) existing += (await payload.count({ collection: c })).totalDocs
  const sync = Boolean(opts.sync) && existing > 0
  if (existing > 0 && !sync) {
    if (!opts.reset) throw new Error('The database already has content. Import with reset to replace it.')
    for (const c of CONTENT_COLLECTIONS) await payload.delete({ collection: c, where: { id: { exists: true } }, context: ctx })
  }
  // Without a sync every item is written anew, so the records start over with it.
  if (!sync) await payload.delete({ collection: RECORDS as never, where: { id: { exists: true } }, context: ctx })
  const rec = await planRecords(payload, PLAN_COLLECTIONS, sync)
  // A sync deletes what it did not write (the plan wins), except forms that have submissions, which
  // need their form. One titled like a plan form becomes that form, so its submissions stay with it.
  const answered = sync ? await formsWithSubmissions(payload) : new Set<number>()
  for (const [c, unrecorded] of rec.unrecorded) {
    if (c === 'forms') {
      const forms = (await payload.find({ collection: 'forms', where: { id: { in: unrecorded } }, pagination: false, depth: 0 })).docs as { id: number; title?: string }[]
      for (const f of forms.filter((f) => answered.has(f.id))) {
        const own = (plan.forms ?? []).find((p) => (p.title[DEFAULT_LOCALE] ?? Object.values(p.title)[0]) === f.title)
        if (own) rec.adopt('forms', own.ref, f.id)
      }
    }
    const gone = unrecorded.filter((id) => c !== 'forms' || !answered.has(id))
    if (!gone.length) continue
    await payload.delete({ collection: c as never, where: { id: { in: gone } }, context: ctx })
    rec.counts.deleted += gone.length
    rec.force()
  }

  // If the import fails part-way, it removes exactly what it created (by id), so the next attempt
  // starts where this one began, and nothing else on the site is touched. A sync keeps what it
  // finished instead: its records say so, and the next sync goes on from there.
  const written: Partial<Record<(typeof CONTENT_COLLECTIONS)[number], (string | number)[]>> = {}
  const wrote = <T extends { id: string | number }>(collection: (typeof CONTENT_COLLECTIONS)[number], doc: T): T => {
    ;(written[collection] ??= []).push(doc.id)
    return doc
  }
  try {
    let toLexical = opts.toLexical
    const html = async (h: string) => {
      toLexical ??= await lexicalConverter(payload)
      // <img data-media-ref="ref"> becomes an upload of that plan media, so rich text can hold images.
      const withUploads = h.replace(/<img\b[^>]*?\bdata-media-ref="([^"]+)"[^>]*>/g, (_m, ref: string) => {
        const id = ids.media.get(ref)
        return id ? `<img data-lexical-upload-id="${id}" data-lexical-upload-relation-to="media" alt="">` : ''
      })
      // <figure data-video> becomes a mark the converter keeps, then the video block (placeVideos).
      const videos: string[] = []
      const withVideos = withUploads.replace(VIDEO, (_m, url: string) => `<p>kit-video-${videos.push(url.replace(/&amp;/g, '&')) - 1}</p>`)
      const state = await toLexical(markDocumentLinks(withVideos, docBySource))
      numberUploadIds(state)
      placeVideos(state, videos)
      documentLinks(state)
      return state
    }
    const total =
      plan.media.length + (plan.people?.length ?? 0) + (plan.documents?.length ?? 0) + (plan.forms?.length ?? 0) + (plan.globalSections?.length ?? 0) * 2 + (plan.pageTemplates?.length ?? 0) + plan.pages.length * 2 + (plan.articles?.length ?? 0) + (plan.redirects?.length ?? 0) + 2
    let done = 0
    const tick = () => opts.onProgress?.(++done, total)
    // Plan documents by their source address: links to it in the text become links to the document.
    const docBySource = new Map<string, number>()
    // Article ids by ref, for redirects to an article (toArticle).
    const articleIds = new Map<string, number>()
    const ids = { media: new Map<string, number>(), pages: new Map<string, number>(), people: new Map<string, number>(), documents: new Map<string, number>(), forms: new Map<string, number>(), globalSections: new Map<string, number>() }

    /** Creates a new item's document, or updates the one it became last time. */
    async function put(collection: (typeof CONTENT_COLLECTIONS)[number], d: Decision, data: object): Promise<{ id: number }> {
      if (d.status === 'new') return wrote(collection, (await payload.create({ collection, data: data as never, locale: DEFAULT_LOCALE, context: ctx })) as { id: number })
      return (await payload.update({ collection, id: d.id!, data: cleared(data) as never, locale: DEFAULT_LOCALE, context: ctx })) as { id: number }
    }

    // Each upload gets its own context object: the storage plugin leaves a skip flag on the context it
    // is given, so one shared object made every upload after the first skip object storage.
    async function upload(collection: 'media' | 'documents', source: string, data: Record<string, unknown>, d: Decision): Promise<{ id: number }> {
      if (d.status === 'changed' && !d.fileChanged) return put(collection, d, data)
      // Anything that looks like a URL goes through fetchMedia, which refuses all but public https.
      let file: { file: { data: Buffer; mimetype: string; name: string; size: number } } | { filePath: string }
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(source)) {
        try {
          const f = await fetchMedia(source)
          file = { file: { ...f, size: f.data.length } }
        } catch (e) {
          // Name the whole URL: the plan's author must be able to find the line to fix.
          const message = e instanceof Error ? e.message : String(e)
          throw new Error(message.includes(source) ? message : `${source}: ${message}`)
        }
      } else {
        file = { filePath: localFiles.get(source) ?? (await resolveLocalFile(baseDir, source)) }
      }
      if (d.status === 'new') return wrote(collection, (await payload.create({ collection, data: data as never, ...file, locale: DEFAULT_LOCALE, context: { ...ctx } })) as { id: number })
      const update = (overwriteExistingFiles: boolean) =>
        payload.update({ collection, id: d.id!, data: cleared(data) as never, ...file, overwriteExistingFiles, locale: DEFAULT_LOCALE, context: { ...ctx } })
      // Overwriting keeps the file's own name. Two items can come from files of the same name (a list
      // picture and the story's own, say), and when another document holds that name Payload refuses
      // it: then the file is uploaded under a free name instead.
      try {
        return wrote(collection, (await update(true)) as { id: number })
      } catch (e) {
        if (!filenameTaken(e)) throw e
        return wrote(collection, (await update(false)) as { id: number })
      }
    }

    async function localized(collection: string, id: number, item: Record<string, unknown>, fields: string[], resolve = false) {
      for (const l of others) {
        const data = localeData(item, l, fields)
        if (!Object.values(data).some((v) => v !== undefined)) continue
        await payload.update({ collection: collection as never, id, locale: l, data: (resolve ? await resolveValue(data, ids, html) : data) as never, context: ctx })
      }
    }

    for (const m of plan.media) {
      const d = rec.decide('media', m.ref, m, await fileFingerprint(m.source, localFiles.get(m.source)))
      const id = d.status === 'same' ? d.id! : (await upload('media', m.source, { ...localeData(m, DEFAULT_LOCALE, ['alt']), credit: m.credit }, d)).id
      ids.media.set(m.ref, id)
      if (d.status !== 'same') await localized('media', id, m, ['alt'])
      await rec.record(d, id)
      tick()
    }
    for (const p of plan.people ?? []) {
      const d = rec.decide('people', p.ref, p)
      const data = { ...localeData(p, DEFAULT_LOCALE, ['name', 'role', 'email', 'phone', 'bio']), image: p.image ? ids.media.get(p.image) : undefined, site }
      const id = d.status === 'same' ? d.id! : (await put('people', d, data)).id
      ids.people.set(p.ref, id)
      if (d.status !== 'same') await localized('people', id, p, ['role', 'bio'])
      await rec.record(d, id)
      tick()
    }
    for (const doc of plan.documents ?? []) {
      const d = rec.decide('documents', doc.ref, doc, await fileFingerprint(doc.source, localFiles.get(doc.source)))
      const data = { ...localeData(doc, DEFAULT_LOCALE, ['title', 'description']), docType: doc.docType, language: doc.language, sites: [site] }
      const id = d.status === 'same' ? d.id! : (await upload('documents', doc.source, data, d)).id
      ids.documents.set(doc.ref, id)
      docBySource.set(doc.source, id)
      if (d.status !== 'same') await localized('documents', id, doc, ['title', 'description'])
      await rec.record(d, id)
      tick()
    }
    for (const f of plan.forms ?? []) {
      const d = rec.decide('forms', f.ref, f)
      if (d.status === 'same') {
        ids.forms.set(f.ref, d.id!)
        await rec.record(d, d.id!)
        tick()
        continue
      }
      // The plugin does not localize the title: the default language's, else the first given.
      const title = f.title[DEFAULT_LOCALE] ?? Object.values(f.title)[0]
      const data = { title, ...(await formData(f, DEFAULT_LOCALE, html)), ...retentionFromPlan(f.retention), emails: [] }
      let doc: { id: number; fields?: FormRow[] }
      try {
        doc = (await put('forms', d, data)) as typeof doc
      } catch (e) {
        // Name the form: the plan's author must be able to find it.
        throw new Error(`form "${f.ref}": ${e instanceof Error ? e.message : String(e)}`)
      }
      ids.forms.set(f.ref, doc.id)
      for (const l of others) {
        if (!hasLocale(f, l)) continue
        try {
          await payload.update({ collection: 'forms', id: doc.id, locale: l, data: (await formData(f, l, html, doc.fields)) as never, context: ctx })
        } catch (e) {
          throw new Error(`form "${f.ref}" (${l}): ${e instanceof Error ? e.message : String(e)}`)
        }
      }
      await rec.record(d, doc.id)
      tick()
    }
    // Global sections come before pages, which point at them. Their layouts may link to pages, so those
    // are filled in once the pages exist (below).
    const sections = new Map<string, Decision>()
    for (const g of plan.globalSections ?? []) {
      const d = rec.decide('globalSections', g.ref, g)
      sections.set(g.ref, d)
      const id = d.status === 'new' ? (wrote('globalSections', await payload.create({ collection: 'globalSections', data: { title: g.title, site, _status: 'published' } as never, locale: DEFAULT_LOCALE, context: ctx })).id as number) : d.id!
      ids.globalSections.set(g.ref, id)
      tick()
    }
    // Pages link to each other (and may link both ways), so create them all first, then fill in layouts.
    const ordered = orderPages(plan.pages)
    const pages = new Map<string, Decision>()
    for (const p of ordered) {
      const d = rec.decide('pages', p.ref, p)
      pages.set(p.ref, d)
      if (d.status === 'same') {
        ids.pages.set(p.ref, d.id!)
        tick()
        continue
      }
      const base = {
        site,
        isHome: p.isHome ?? false,
        order: p.order,
        hideFromNav: p.hideFromNav,
        backLink: p.backLink,
        hideBand: p.hideBand,
        contents: p.contents,
        contentsIntro: p.contentsIntro,
        parent: p.parent ? ids.pages.get(p.parent) : undefined,
        cardImage: p.cardImage ? ids.media.get(p.cardImage) : undefined,
        _status: 'published',
      }
      const doc = await put('pages', d, { ...base, ...localeData(p, DEFAULT_LOCALE, ['title', 'slug', 'summary', 'bandTitle']) })
      ids.pages.set(p.ref, doc.id)
      await localized('pages', doc.id, p, ['title', 'slug', 'summary', 'bandTitle'])
      tick()
    }
    for (const g of plan.globalSections ?? []) {
      const d = sections.get(g.ref)!
      const id = ids.globalSections.get(g.ref)!
      if (d.status !== 'same') {
        const data = await resolveValue(localeData(g, DEFAULT_LOCALE, ['layout']), ids, html)
        await payload.update({ collection: 'globalSections', id, locale: DEFAULT_LOCALE, data: { ...cleared(data as object), title: g.title, _status: 'published' } as never, context: ctx })
        await localized('globalSections', id, g, ['layout'], true)
      }
      await rec.record(d, id)
      tick()
    }
    for (const p of ordered) {
      const d = pages.get(p.ref)!
      const id = ids.pages.get(p.ref)!
      if (d.status !== 'same') {
        const data = await resolveValue(localeData(p, DEFAULT_LOCALE, ['meta', 'layout']), ids, html)
        await payload.update({ collection: 'pages', id, locale: DEFAULT_LOCALE, data: { ...cleared(data as object), _status: 'published' } as never, context: ctx })
        await localized('pages', id, p, ['meta', 'layout'], true)
      }
      await rec.record(d, id)
      tick()
    }
    // Page templates once the pages exist, since their sections may link to pages.
    for (const t of plan.pageTemplates ?? []) {
      const d = rec.decide('pageTemplates', t.ref, t)
      if (d.status === 'same') {
        await rec.record(d, d.id!)
        tick()
        continue
      }
      const layout = await resolveValue(localeData(t, DEFAULT_LOCALE, ['layout']), ids, html)
      const doc = await put('pageTemplates', d, { site, name: t.name, ...(layout as object) })
      await localized('pageTemplates', doc.id, t, ['layout'], true)
      await rec.record(d, doc.id)
      tick()
    }
    for (const a of plan.articles ?? []) {
      const d = rec.decide('articles', a.ref, a)
      if (d.status === 'same') {
        articleIds.set(a.ref, d.id!)
        await rec.record(d, d.id!)
        tick()
        continue
      }
      const contentHtml = a.contentHtml?.[DEFAULT_LOCALE]
      const data = {
        site,
        kind: a.kind,
        publishedAt: a.publishedAt,
        heroImage: a.heroImage ? ids.media.get(a.heroImage) : undefined,
        cardImage: a.cardImage ? ids.media.get(a.cardImage) : undefined,
        _status: 'published',
        ...localeData(a, DEFAULT_LOCALE, ['title', 'slug', 'lead', 'meta']),
        content: contentHtml ? await html(contentHtml) : undefined,
      }
      const doc = await put('articles', d, data)
      articleIds.set(a.ref, doc.id)
      for (const l of others) {
        const c = a.contentHtml?.[l]
        const ld = { ...localeData(a, l, ['title', 'slug', 'lead', 'meta']), content: c ? await html(c) : undefined }
        if (Object.values(ld).some((v) => v !== undefined)) await payload.update({ collection: 'articles', id: doc.id, locale: l, data: ld as never, context: ctx })
      }
      await rec.record(d, doc.id)
      tick()
    }
    const link = (page?: string, url?: string, label?: string) =>
      page ? { type: 'reference', reference: { relationTo: 'pages', value: ids.pages.get(page) }, label } : { type: 'custom', url, label }
    const settingsFor = async (l: (typeof LOCALES)[number]) => ({
      nav: (plan.settings.nav[l] ?? []).map((i) => ({ link: link(i.page, undefined, i.label) })),
      contactLink: plan.settings.contact?.[l] ? link(plan.settings.contact[l]!.page, undefined, plan.settings.contact[l]!.label) : undefined,
      footerColumns: await Promise.all(
        (plan.settings.footer?.[l] ?? []).map(async (c) => ({
          heading: c.heading,
          text: c.text ? await html(c.text) : undefined,
          links: (c.links ?? []).map((x) => ({ link: link(x.page, x.url, x.label) })),
        })),
      ),
      legalLinks: (plan.settings.legalLinks?.[l] ?? []).map((x) => ({ link: link(x.page, x.url, x.label) })),
      copyright: plan.settings.copyright?.[l],
      footerText: plan.settings.footerText?.[l] ? await html(plan.settings.footerText[l]!) : undefined,
    })
    const sd = rec.decide('site-settings', site, plan.settings)
    if (sd.status === 'same') await rec.record(sd, sd.id!)
    else {
      const footerSection = plan.settings.footerSection ? ids.globalSections.get(plan.settings.footerSection) : undefined
      const settings = await put('site-settings', sd, { site, ...(await settingsFor(DEFAULT_LOCALE)), footerSection, phone: plan.settings.phone, email: plan.settings.email, address: plan.settings.address, _status: 'published' })
      for (const l of others) await payload.update({ collection: 'site-settings', id: settings.id, locale: l, data: { ...(await settingsFor(l)), _status: 'published' } as never, context: ctx })
      await rec.record(sd, settings.id)
    }
    tick()
    for (const r of plan.redirects ?? []) {
      const d = rec.decide('redirects', r.from, r)
      const id = d.status === 'same' ? d.id! : (await put('redirects', d, { from: r.from, to: r.toArticle ? { type: 'reference', reference: { relationTo: 'articles', value: articleIds.get(r.toArticle) } } : link(r.toPage, r.toUrl), permanent: r.permanent ?? true })).id
      await rec.record(d, id)
      tick()
    }
    // The design manual: what the move measured is refreshed; its rules are written once (src/lib/design-guide/types.ts).
    if (plan.designGuide) {
      const current = (await payload.findGlobal({ slug: 'design-guide', depth: 0, overrideAccess: true })) as DesignGuideData
      await payload.updateGlobal({ slug: 'design-guide', data: guideUpdate(current, plan.designGuide, SITE_CONFIG.admin.language) as never, overrideAccess: true, context: ctx })
    }
    // Items that left the plan go last, once everything that pointed at them has been written without them.
    const stale = rec.stale()
    for (const c of PLAN_COLLECTIONS) {
      const gone = stale.get(c) ?? []
      if (!gone.length) continue
      // A form with submissions stays (see above); it is no longer the plan's, so its record goes.
      const docs = gone.map((r) => r.doc).filter((id) => c !== 'forms' || !answered.has(id))
      if (docs.length) await payload.delete({ collection: c, where: { id: { in: docs } }, context: ctx })
      await payload.delete({ collection: RECORDS as never, where: { id: { in: gone.map((r) => r.id!) } }, context: ctx })
      for (const r of gone) rec.forget(r)
    }
    // A row without its file is a broken image on the live site that nothing else reports, so the
    // import is not done until every file it stored answers.
    const { checked, missing } = await missingStoredFiles(payload, { media: written.media ?? [], documents: written.documents ?? [] }, opts.fileExists)
    if (missing.length) throw new Error(`${missing.length} of ${checked} stored files are missing from storage, for example ${missing.slice(0, 5).join(', ')}`)
    tick()
    return { media: plan.media.length, pages: plan.pages.length, articles: plan.articles?.length ?? 0, changes: rec.counts }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (sync) throw new Error(`${message} (what was finished is kept; run again to continue)`)
    try {
      for (const c of CONTENT_COLLECTIONS) {
        const ids = written[c]
        if (!ids?.length) continue
        const res = await payload.delete({ collection: c, where: { id: { in: ids } }, context: ctx })
        if (res.errors?.length) throw new Error(`${res.errors.length} of ${ids.length} ${c} could not be deleted`)
      }
      await payload.delete({ collection: RECORDS as never, where: { id: { exists: true } }, context: ctx })
    } catch (cleanup) {
      throw new Error(`${message} (removing what this import wrote also failed: ${cleanup instanceof Error ? cleanup.message : String(cleanup)})`)
    }
    throw new Error(`${message} (everything this import wrote was removed, so it can run again)`)
  }
}
