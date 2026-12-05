// qc: the parity gate before a rebuilt site moves to its domain. Every old page is read on the new
// site and scored for content (text, headings, images, links, title and meta), the menu and footer
// once, the page and document counts, old/new screenshots pixel by pixel, and with style.json the
// design (type, header layout, motion, buttons) measured the same way on both. Writes qc.json,
// qc.md and qc.html; passes only when every score meets its threshold or the difference is listed
// in qc.accept.json (agreed with the customer).
import fs from 'node:fs'
import path from 'node:path'

import { check, defaultLaunch, openBrowser, pathOf, pool, reason, slug, withGuardedPage } from './compare.js'
import { extractPage } from './extract.js'
import { decode } from './html.js'
import { get as netGet } from './net.js'
import { fingerprint, hash, kept, readCache, writeCache } from './qc-cache.js'
import { a11yProblems, captureSettled } from './qc-capture.js'
import { headingScore, linkListScore, matchImages, matchLinks, matchPictures, metaProblems, shownHtml, textSimilarity, uncropped, visualScore, wordDiff } from './qc-score.js'
import { claudeModel, triage as triageShots, TRIAGE_MODEL } from './qc-triage.js'
import { qcHtml, qcMarkdown } from './qc-report.js'
import { designDiff, measurePage, tokensFrom } from './style.js'

export const DEFAULT_THRESHOLDS = Object.freeze({ text: 0.98, headings: 1, images: 1, links: 1, nav: 1, footer: 1, visual: 0.95 })
export const KINDS = ['missing', 'text', 'headings', 'images', 'links', 'meta', 'visual-desktop', 'visual-mobile', 'nav', 'footer', 'count-pages', 'count-documents', 'design', 'a11y']
const VIEWPORTS = [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]
const PAGE_TIMEOUT_MS = 45_000
// A capture missing pictures is taken again: the old site's more often, as it is kept for later rounds.
const TRIES = { old: 3, new: 2 }
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const pct = (x) => `${Math.floor(x * 1000) / 10} %`

/** qc.config.json (optional): thresholds and per-site masks (CSS selectors hidden before screenshots). */
export function readConfig(out) {
  const file = path.join(out, 'qc.config.json')
  const cfg = fs.existsSync(file) ? readJson(file) : {}
  const thresholds = { ...DEFAULT_THRESHOLDS }
  for (const [k, v] of Object.entries(cfg.thresholds ?? {})) {
    if (!(k in DEFAULT_THRESHOLDS) || typeof v !== 'number' || v < 0 || v > 1) throw new Error(`qc.config.json: thresholds.${k} must be one of ${Object.keys(DEFAULT_THRESHOLDS).join(', ')} with a number from 0 to 1`)
    thresholds[k] = v
  }
  const masks = { old: [], new: [] }
  for (const side of ['old', 'new']) {
    const list = cfg.masks?.[side] ?? []
    if (!Array.isArray(list) || list.some((s) => typeof s !== 'string' || !s.trim() || s.length > 200)) throw new Error(`qc.config.json: masks.${side} must be a list of CSS selectors`)
    masks[side] = list
  }
  return { thresholds, masks }
}

/** qc.accept.json (optional): [{ page: "/path" or "*", kind, reason }], differences the customer accepted. */
export function readAccepted(out) {
  const file = path.join(out, 'qc.accept.json')
  if (!fs.existsSync(file)) return []
  const list = readJson(file)
  if (!Array.isArray(list)) throw new Error('qc.accept.json must be a list of { page, kind, reason }')
  list.forEach((a, i) => {
    if (typeof a?.page !== 'string' || !(a.page === '*' || a.page.startsWith('/'))) throw new Error(`qc.accept.json[${i}].page must be a path or "*"`)
    if (!KINDS.includes(a.kind)) throw new Error(`qc.accept.json[${i}].kind must be one of ${KINDS.join(', ')}`)
    if (typeof a.reason !== 'string' || !a.reason.trim()) throw new Error(`qc.accept.json[${i}].reason is required: what the customer agreed to`)
  })
  return list
}

/** Marks each problem accepted (with the reason) when qc.accept.json lists it. */
export function applyAccepted(problems, page, accepted) {
  return problems.map((p) => {
    const a = accepted.find((x) => x.kind === p.kind && (x.page === '*' || x.page === page))
    return a ? { ...p, accepted: a.reason } : p
  })
}

/** Content problems of one page against its thresholds. */
export function scorePage(oldPage, newPage, { thresholds, moved, dead, oldOrigin, newOrigin, expectedPath }) {
  const scores = {
    text: textSimilarity(shownHtml(oldPage.mainHtml), shownHtml(newPage.mainHtml)),
    headings: headingScore(oldPage.headings ?? [], newPage.headings ?? []),
    images: matchImages(oldPage.images ?? [], newPage.images ?? []),
    links: matchLinks(oldPage.links ?? [], newPage.links ?? [], { oldOrigin, newOrigin, moved, dead, self: oldPage.path }),
  }
  const problems = []
  if (scores.text < thresholds.text) {
    const d = wordDiff(shownHtml(oldPage.mainHtml), shownHtml(newPage.mainHtml))
    const quote = (list) => list.map((x) => `«${x}»`).join(' ')
    const what = d ? `${d.missing.length ? `; missing ${quote(d.missing)}` : ''}${d.extra.length ? `; added ${quote(d.extra)}` : ''}` : ''
    problems.push({ kind: 'text', detail: `${pct(scores.text)} of the words match (needs ${pct(thresholds.text)})${what}` })
  }
  if (scores.headings.score < thresholds.headings) problems.push({ kind: 'headings', detail: `missing or out of order: ${scores.headings.missing.slice(0, 5).join(' | ') || '–'}${scores.headings.extra.length ? `; extra: ${scores.headings.extra.slice(0, 5).join(' | ')}` : ''}` })
  if (scores.images.score < thresholds.images) problems.push({ kind: 'images', detail: `${scores.images.missing.length} not found: ${scores.images.missing.slice(0, 5).join(', ')}` })
  if (scores.links.score < thresholds.links) problems.push({ kind: 'links', detail: `${scores.links.missing.length} not found: ${scores.links.missing.slice(0, 5).join(', ')}` })
  for (const m of metaProblems(oldPage, newPage, { expectedPath })) problems.push({ kind: 'meta', detail: m })
  const pictures = scores.images.missing.length && scores.images.spare.length ? { missing: scores.images.missing, spare: scores.images.spare, of: scores.images.total } : undefined
  return { scores: { text: scores.text, headings: scores.headings.score, images: scores.images.score, links: scores.links.score }, problems, ...(pictures ? { pictures } : {}) }
}

/**
 * Old pages the new site sends to the list they belong to: a page that lands where one of the old
 * pages above it (not the home page) now is, like a tag list sent to its blog. lands: old path →
 * where it is on the new site. Returns old path → the page above it.
 */
export function mergedPages(lands) {
  const merged = new Map()
  for (const [p, to] of lands) {
    const segs = p.split('/').filter(Boolean)
    // Not into a language's home page either: sending pages there hides that they are gone.
    for (let n = segs.length - 1; n >= (/^[a-z]{2}(-[a-z]{2})?$/i.test(segs[0] ?? '') ? 2 : 1); n--) {
      const up = '/' + segs.slice(0, n).join('/')
      if (lands.get(up) === to) { merged.set(p, up); break }
    }
  }
  return merged
}

// Run in the page: a small grey copy of an image (its bytes, base64), 96 pixels on its longer side,
// one byte per pixel (see pictureDistance). null when the browser cannot draw it.
const THUMB = async (b64) => {
  try {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(new Blob([bytes]))
    const scale = 96 / Math.max(bmp.width, bmp.height)
    const w = Math.max(1, Math.round(bmp.width * scale))
    const h = Math.max(1, Math.round(bmp.height * scale))
    const canvas = new OffscreenCanvas(w, h)
    const g = canvas.getContext('2d')
    g.imageSmoothingQuality = 'high'
    // On white, as a page shows it: a logo's transparent pixels would otherwise read as black.
    g.fillStyle = '#fff'
    g.fillRect(0, 0, w, h)
    g.drawImage(bmp, 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h).data
    let grey = ''
    for (let i = 0; i < d.length; i += 4) grey += String.fromCharCode(Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114))
    return { w, h, grey: btoa(grey) }
  } catch { return null }
}

/** Small grey copies of the images at these addresses (see THUMB), null where one cannot be read. */
async function thumbnails(urls, { opened, get, allowPrivate, newOrigin, deadline }) {
  const thumbs = new Map()
  await withGuardedPage(opened.browser, { width: 200, height: 200 }, { guard: opened.guard, timeoutMs: PAGE_TIMEOUT_MS }, async (page) => {
    const bytes = await pool(urls, async (u) => {
      if (Date.now() >= deadline) return null
      try {
        const r = await get(u, { allowPrivate: allowPrivate && new URL(u).origin === newOrigin, accept: 'image/*', maxBytes: 8 * 1024 * 1024 })
        return r.status === 200 && !r.truncated ? r.body : null
      } catch { return null }
    })
    for (const [i, u] of urls.entries()) {
      const t = bytes[i] ? await page.evaluate(THUMB, bytes[i].toString('base64')) : null
      thumbs.set(u, t ? { w: t.w, h: t.h, grey: Buffer.from(t.grey, 'base64') } : null)
    }
  })
  return thumbs
}

/** Requests a page in full (permanent redirects already resolved by check()). */
async function fetchHtml(url, { get, allowPrivate }) {
  const r = await get(url, { allowPrivate, accept: 'text/html,application/xhtml+xml' })
  if (r.status !== 200) throw new Error(`${url} answered ${r.status}`)
  return decode(r.body, r.headers['content-type'])
}

/** Locations in the new site's sitemap (one level of sitemap index followed, same origin only). */
async function sitemapCount(origin, { get, allowPrivate }) {
  const locs = async (url) => {
    const r = await get(url, { allowPrivate, maxBytes: 5 * 1024 * 1024 })
    if (r.status !== 200) throw new Error(`${url} answered ${r.status}`)
    const xml = r.body.toString('utf8')
    return { index: /<sitemapindex/i.test(xml), locs: [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]) }
  }
  const top = await locs(`${origin}/sitemap.xml`)
  if (!top.index) return new Set(top.locs).size
  const all = new Set()
  for (const child of top.locs.filter((u) => new URL(u, origin).origin === origin)) for (const l of (await locs(new URL(child, origin).href)).locs) all.add(l)
  return all.size
}

async function apiCount(origin, collection, { get, allowPrivate }) {
  const r = await get(`${origin}/api/${collection}?limit=1&depth=0`, { allowPrivate, accept: 'application/json' })
  if (r.status !== 200) throw new Error(`/api/${collection} answered ${r.status}`)
  const n = JSON.parse(r.body.toString('utf8')).totalDocs
  if (!Number.isInteger(n)) throw new Error(`/api/${collection} gave no totalDocs`)
  return n
}

/** Pages to screenshot: the home page and up to 3 examples per template, or every page. */
function shotPaths(extracted, home, { allPages, maxShots }) {
  const paths = allPages ? extracted.pages.map((p) => p.path) : [home, ...extracted.templates.flatMap((t) => t.examples.slice(0, 3).map((u) => new URL(u).pathname))]
  return [...new Set(paths)].slice(0, maxShots)
}

/**
 * @param {string} out a crawl folder after extract (extract.json, inventory.json, urls.json)
 * fresh: take every screenshot again instead of using the ones in qc.cache.json. triage: ask Claude
 * about each failing screenshot ({ model } for the Anthropic API, { ask } for a stand-in).
 * @param {{ newBase: string, allowPrivate?: boolean, allPages?: boolean, maxShots?: number, budgetMs?: number, fresh?: boolean, triage?: { model?: string, ask?: Function } | null, settleMs?: number, log?: (s: string) => void, get?: typeof netGet, launchBrowser?: Function, lookup?: Function }} opts
 */
export async function qc(out, { newBase, allowPrivate = false, allPages = false, maxShots = 40, budgetMs = 20 * 60_000, fresh = false, triage = null, settleMs, log = () => {}, get = netGet, launchBrowser = defaultLaunch, lookup }) {
  const deadline = Date.now() + budgetMs
  const over = () => Date.now() >= deadline
  const exFile = path.join(out, 'extract.json')
  if (!fs.existsSync(exFile)) throw new Error('qc needs extract.json in the crawl folder: run extract first')
  const extracted = readJson(exFile)
  const inventory = readJson(path.join(out, 'inventory.json'))
  const { thresholds, masks } = readConfig(out)
  const accepted = readAccepted(out)
  const oldOrigin = new URL(inventory.source).origin
  const newOrigin = new URL(newBase).origin
  const notes = []

  // 1. Where each old page is on the new site (200, or permanent redirects to a 200).
  const resolved = (await pool(extracted.pages, async (p) => (over() ? null : { p, r: await check(p.url, newOrigin, allowPrivate, get) }))).filter(Boolean)
  const moved = new Map(resolved.filter(({ r }) => r.ok && r.final).map(({ p, r }) => [p.path.replace(/\/+$/, '') || '/', pathOf(r.final).replace(/\/+$/, '') || '/']))
  // Old pages the crawl found already gone: a link to one was dead on the old site too.
  const dead = new Set((inventory.pages ?? []).filter((p) => (p.status === 404 || p.status === 410) && new URL(p.url).origin === oldOrigin).map((p) => { const u = new URL(p.url); return (u.pathname.replace(/\/+$/, '') || '/') + u.search }))
  const merged = mergedPages(new Map(resolved.filter(({ r }) => r.ok).map(({ p, r }) => [p.path.replace(/\/+$/, '') || '/', pathOf(r.final ?? r.target).replace(/\/+$/, '') || '/'])))

  // 2. Content, page by page.
  const pages = await pool(resolved, async ({ p, r }) => {
    const base = { path: p.path, old: p.url, new: r.final ?? r.target, template: p.template }
    if (!r.ok) return { ...base, problems: [{ kind: 'missing', detail: `answers ${r.status}${r.note ? ` (${r.note})` : ''}` }] }
    const into = merged.get(p.path.replace(/\/+$/, '') || '/')
    if (into) return { ...base, problems: [], merged: into }
    if (over()) return { ...base, problems: [], unchecked: true }
    try {
      const html = await fetchHtml(base.new, { get, allowPrivate })
      const fresh = extractPage(html, base.new)
      const scored = scorePage(p, fresh, { thresholds, moved, dead, oldOrigin, newOrigin, expectedPath: pathOf(base.new) })
      log(`content ${p.path}: ${scored.problems.length ? scored.problems.map((x) => x.kind).join(', ') : 'ok'}`)
      return { ...base, ...scored, fresh, fingerprint: fingerprint(html) }
    } catch (e) {
      return { ...base, problems: [{ kind: 'missing', detail: reason(e) }] }
    }
  })
  if (resolved.length < extracted.pages.length || pages.some((p) => p.unchecked)) notes.push('Stopped at the time budget before every page was checked. Run qc again with a larger --budget.')
  const mergedList = pages.filter((p) => p.merged)
  if (mergedList.length) notes.push(`${mergedList.length} old pages now go to the list they belong to and were not compared (for example ${mergedList[0].path} → ${mergedList[0].merged}): check that this is what was agreed.`)

  // 2b. Old images not found by name or alt text: compared by what they show, so a picture the new
  // site renamed, resized, shows uncropped or cut to another shape still counts.
  const unsure = pages.filter((p) => p.pictures)
  if (unsure.length && !over()) {
    const opened = await openBrowser({ origin: newOrigin, allowPrivate, launchBrowser, lookup })
    if (opened.skipped) notes.push('Images not found by name or alt text were not compared by what they show (no browser).')
    else {
      try {
        const urls = [...new Set(unsure.flatMap((p) => [...p.pictures.missing.map(uncropped), ...p.pictures.spare]))]
        const thumbs = await thumbnails(urls, { opened, get, allowPrivate, newOrigin, deadline })
        for (const p of unsure) {
          const found = matchPictures(p.pictures.missing, p.pictures.spare, thumbs)
          if (!found.length) continue
          const missing = p.pictures.missing.filter((src) => !found.includes(src))
          p.scores.images = (p.pictures.of - missing.length) / p.pictures.of
          p.problems = p.problems.filter((x) => x.kind !== 'images')
          if (p.scores.images < thresholds.images) p.problems.push({ kind: 'images', detail: `${missing.length} not found: ${missing.slice(0, 5).join(', ')}` })
        }
      } finally { await opened.close() }
    }
  }

  // 3. The menu and footer, and the counts. extract keeps the site's most common menu and footer;
  // each is compared with the new version of an old page that had exactly that one (on a site in
  // two languages, a page in the same language).
  const site = { problems: [] }
  const oldByPath = new Map(extracted.pages.map((p) => [p.path, p]))
  const pageWith = (pick) => {
    const want = JSON.stringify(pick(extracted) ?? null)
    return pages.find((p) => p.fresh && JSON.stringify(pick(oldByPath.get(p.path) ?? {}) ?? null) === want) ?? pages.find((p) => p.fresh)
  }
  const navPage = pageWith((x) => x.nav)
  const footerPage = pageWith((x) => x.footer?.links)
  if (navPage) {
    site.nav = linkListScore(extracted.nav ?? [], navPage.fresh.nav ?? [], { oldOrigin, newOrigin, moved })
    site.footer = linkListScore(extracted.footer?.links ?? [], footerPage.fresh.footer?.links ?? [], { oldOrigin, newOrigin, moved })
    if (site.nav.score < thresholds.nav) site.problems.push({ kind: 'nav', detail: `menu items not found (compared on ${navPage.path}): ${site.nav.missing.slice(0, 8).join(' | ')}` })
    if (site.footer.score < thresholds.footer) site.problems.push({ kind: 'footer', detail: `footer links not found (compared on ${footerPage.path}): ${site.footer.missing.slice(0, 8).join(' | ')}` })
  }
  site.counts = { pages: { old: extracted.pages.length }, documents: { old: (inventory.documents ?? []).filter((d) => new URL(d.url).origin === oldOrigin).length }, images: { old: (inventory.media ?? []).length } }
  const count = async (key, fn) => { try { site.counts[key].new = await fn() } catch (e) { notes.push(`Could not count ${key} on the new site: ${reason(e)}`) } }
  await count('pages', () => sitemapCount(newOrigin, { get, allowPrivate }))
  await count('documents', () => apiCount(newOrigin, 'documents', { get, allowPrivate }))
  await count('images', () => apiCount(newOrigin, 'media', { get, allowPrivate }))
  for (const key of ['pages', 'documents']) {
    const c = site.counts[key]
    if (c.new === undefined) site.problems.push({ kind: `count-${key}`, detail: `could not be counted on the new site` })
    else if (c.new !== c.old) site.problems.push({ kind: `count-${key}`, detail: `old site ${c.old}, new site ${c.new}` })
  }
  site.problems = applyAccepted(site.problems, '*', accepted)

  // 4. Screenshots, old and new, scored pixel by pixel, a few pages at a time. Captures in
  // qc.cache.json are used again: the old site's (--fresh takes them anew), and a new page's while
  // its HTML is the same; so are the scores of a pair already compared.
  const styleFile = path.join(out, 'style.json')
  const design = fs.existsSync(styleFile) ? readJson(styleFile) : null
  if (!design) notes.push('The design was not compared: run style on the old site first, then qc again.')
  const byPath = new Map(pages.map((p) => [p.path, p]))
  const homePath = new URL(inventory.source).pathname
  const wanted = shotPaths(extracted, homePath, { allPages, maxShots }).map((p) => byPath.get(p)).filter((p) => p?.fresh)
  const cache = readCache(out)
  const maskKey = { old: hash(JSON.stringify(masks.old)), new: hash(JSON.stringify(masks.new)) }
  const reused = { old: 0, new: 0 }
  const unloaded = { old: 0, new: 0 }
  const findings = []
  let shotsDone = 0
  let stopped = false
  if (!over() && wanted.length) {
    const opened = await openBrowser({ origin: newOrigin, allowPrivate, launchBrowser, lookup })
    if (opened.skipped) notes.push(`${opened.skipped} Visual parity was not checked, so qc cannot pass.`)
    else {
      fs.mkdirSync(path.join(out, 'shots', 'qc'), { recursive: true })
      const used = new Set()
      const named = wanted.map((page) => ({ page, name: slug(page.path, used) }))
      // One side's capture: the kept one when it was taken the same way, else a new one (kept when complete).
      const shoot = async (side, key, same, url, viewport, file, opts) => {
        const had = !fresh && kept(cache, side, key, same, out)
        if (had) { reused[side]++; return { ...had, transient: [] } }
        log(`screenshots ${url} (${viewport.width}px)`)
        const got = await captureSettled(opened.browser, url, viewport, path.join(out, file), opts, TRIES[side])
        const entry = { ...same, at: Date.now(), boxes: got.boxes, truncated: got.truncated, broken: got.broken, ...(got.a11y ? { a11y: got.a11y } : {}) }
        if (got.transient.length) { delete cache[side][key]; unloaded[side]++ } else cache[side][key] = entry
        return { ...entry, transient: got.transient }
      }
      try {
        await pool(named, async ({ page, name }) => {
          if (stopped) return
          page.visual = {}
          const brokenNew = new Set()
          for (const [vp, viewport] of VIEWPORTS) {
            if (over()) { stopped = true; return }
            const files = { old: `shots/qc/${name}-${vp}-old.png`, new: `shots/qc/${name}-${vp}-new.png`, diff: `shots/qc/${name}-${vp}-diff.png` }
            try {
              const opts = { guard: opened.guard, timeoutMs: Math.min(PAGE_TIMEOUT_MS, deadline - Date.now()), settleMs }
              const a = await shoot('old', `${vp} ${page.old}`, { masks: maskKey.old, file: files.old }, page.old, viewport, files.old, { ...opts, masks: masks.old })
              const newKey = `${vp} ${page.new}`
              const b = await shoot('new', newKey, { fingerprint: page.fingerprint, masks: maskKey.new, file: files.new }, page.new, viewport, files.new, { ...opts, masks: masks.new, a11y: true })
              let v = b.score?.against === a.at && fs.existsSync(path.join(out, files.diff)) ? b.score : null
              if (!v) {
                const s = visualScore(fs.readFileSync(path.join(out, files.old)), fs.readFileSync(path.join(out, files.new)), { oldBoxes: a.boxes, newBoxes: b.boxes })
                fs.writeFileSync(path.join(out, files.diff), s.diff)
                v = { against: a.at, similarity: s.similarity, bands: s.bands.slice(0, 3) }
                if (cache.new[newKey]?.at === b.at && !a.transient.length) cache.new[newKey].score = v
              }
              page.visual[vp] = { similarity: v.similarity, ...files, truncated: a.truncated || b.truncated, bands: v.bands }
              if (b.a11y?.length) findings.push({ path: page.path, a11y: b.a11y })
              for (const u of b.broken ?? []) brokenNew.add(u)
              if (v.similarity < thresholds.visual) {
                const least = v.bands.filter((x) => x.similarity < thresholds.visual).slice(0, 2).map((x) => `«${x.label}» ${pct(x.similarity)}`)
                const late = (list, where, tries) => (list.length ? `; ${list.length} picture${list.length === 1 ? '' : 's'} on the ${where} page did not load in ${tries} tries (${list[0]}): run qc again` : '')
                page.problems.push({ kind: `visual-${vp}`, detail: `${pct(v.similarity)} of the pixels match (needs ${pct(thresholds.visual)})${least.length ? `; least alike: ${least.join(', ')}` : ''}${late(a.transient, 'old', TRIES.old)}${late(b.transient, 'new', TRIES.new)}` })
              }
            } catch (e) {
              page.problems.push({ kind: `visual-${vp}`, detail: `screenshot failed: ${String(e.message).split('\n')[0]}` })
            }
          }
          if (brokenNew.size) page.problems.push({ kind: 'images', detail: `${brokenNew.size} picture${brokenNew.size === 1 ? '' : 's'} the new site refuses (4xx): ${[...brokenNew].slice(0, 5).join(', ')}` })
          shotsDone++
        })
        if (stopped) notes.push(`Screenshots stopped at the time budget after ${shotsDone} pages; the ones taken are kept for the next round.`)
        // 4b. The design: the probe `style` ran on the old site, now on the same pages of the new one.
        if (design && !over()) {
          const fresh = []
          for (const m of design.pages ?? []) {
            const p = pathOf(m.url).replace(/\/+$/, '') || '/'
            const got = await measurePage(opened, new URL(moved.get(p) ?? p, newOrigin).href, { deadline, notes, log })
            if (got.desktop) fresh.push(got)
          }
          if (fresh.length) {
            site.design = designDiff(design.tokens ?? {}, tokensFrom(fresh).tokens)
            site.problems.push(...applyAccepted(site.design.map((detail) => ({ kind: 'design', detail })), '*', accepted))
          } else notes.push('The design could not be measured on the new site.')
        }
      } finally { await opened.close() }
    }
  }
  if (shotsDone < wanted.length && !notes.some((n) => n.startsWith('Screenshots stopped'))) notes.push(`Screenshots taken for ${shotsDone} of ${wanted.length} pages.`)
  writeCache(out, cache)
  if (reused.old || reused.new) notes.push(`Used ${reused.old} old-site and ${reused.new} new-site screenshots from earlier rounds (qc.cache.json); --fresh takes them all again.`)
  if (unloaded.old || unloaded.new) notes.push(`Pictures did not load in ${unloaded.old} old-site and ${unloaded.new} new-site screenshots, even after more tries: those were not kept, and the next round takes them again.`)
  if (shotsDone) {
    site.problems.push(...applyAccepted(a11yProblems(findings), '*', accepted))
    notes.push(`Accessibility (axe-core, WCAG 2.1 AA, serious and critical) was checked on the ${shotsDone} screenshotted pages of the new site.`)
  }

  // 4c. --triage: Claude's view of each failing screenshot's least alike band. Advice for whoever
  // reviews the report; it changes no score.
  if (triage && !over()) {
    const items = pages
      .flatMap((p) => Object.entries(p.visual ?? {}).filter(([, v]) => v.similarity < thresholds.visual && v.bands?.length).map(([vp, v]) => ({ page: p, vp, v })))
      .sort((x, y) => x.v.similarity - y.v.similarity)
      .map(({ page, vp, v }) => ({ id: `${page.path} (${vp})`, page, vp, label: v.bands[0].label, old: { file: path.join(out, v.old), from: v.bands[0].old[0], to: v.bands[0].old[1] }, new: { file: path.join(out, v.new), from: v.bands[0].new[0], to: v.bands[0].new[1] } }))
    if (items.length) {
      const model = triage.model ?? TRIAGE_MODEL
      try {
        const t = await triageShots(items, triage.ask ?? (await claudeModel(model)), { log })
        for (const item of items) {
          const r = t.results.get(item.id)
          if (!r) continue
          item.page.visual[item.vp].triage = r
          const problem = item.page.problems.find((x) => x.kind === `visual-${item.vp}`)
          if (problem) problem.detail += `; Claude: ${r.verdict}, ${r.reason}`
        }
        site.triage = { model, calls: t.calls, tokens: t.tokens }
        notes.push(`${model.startsWith('ollama:') ? 'A local model' : 'Claude'} (${model}) looked at ${t.results.size} of ${items.length} failing screenshots: ${t.tokens.input} input and ${t.tokens.output} output tokens.`)
        for (const e of t.errors) notes.push(`Triage: ${e}`)
      } catch (e) { notes.push(`Triage skipped: ${reason(e)}`) }
    }
  }

  // 5. Accepted differences, the verdict, and the reports.
  for (const p of pages) { p.problems = applyAccepted(p.problems, p.path, accepted); delete p.fresh; delete p.pictures; delete p.fingerprint }
  const open = (list) => list.filter((x) => !x.accepted)
  for (const p of pages) p.pass = !p.unchecked && open(p.problems).length === 0
  const complete = resolved.length === extracted.pages.length && !pages.some((p) => p.unchecked) && shotsDone === wanted.length && wanted.length > 0
  const pass = complete && pages.every((p) => p.pass) && open(site.problems).length === 0
  const result = { newBase, checkedAt: new Date().toISOString(), pass, complete, thresholds, summary: { pages: pages.length, passing: pages.filter((p) => p.pass).length, screenshotted: shotsDone }, site, pages, notes }
  fs.writeFileSync(path.join(out, 'qc.json'), JSON.stringify(result, null, 2))
  // One line per run, so `learn` can tell how many rounds each kind of problem took.
  const openKinds = {}
  for (const x of [...pages.flatMap((p) => p.problems), ...site.problems].filter((y) => !y.accepted)) openKinds[x.kind] = (openKinds[x.kind] ?? 0) + 1
  fs.appendFileSync(path.join(out, 'qc.history.jsonl'), JSON.stringify({ checkedAt: result.checkedAt, newBase, pass, summary: result.summary, open: openKinds }) + '\n')
  fs.writeFileSync(path.join(out, 'qc.md'), qcMarkdown(result))
  fs.writeFileSync(path.join(out, 'qc.html'), qcHtml(result))
  return result
}
