// Scores for qc: how closely a new page matches the old one, in content and in pixels. Pure
// functions, so each rule is tested on its own (test/qc-score.test.js).
import path from 'node:path'

import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import { load } from './html.js'
import { DOCUMENT } from './signals.js'

/** Words of a text or HTML fragment: lower case, letters and digits only. */
export function words(textOrHtml) {
  // A space before every tag, so <h3>Team</h3><p>Our…</p> reads «team our», not «teamour».
  const text = /<[a-z!/]/i.test(textOrHtml) ? load(String(textOrHtml).replace(/</g, ' <')).root().text() : String(textOrHtml ?? '')
  return text.toLowerCase().normalize('NFC').match(/[\p{L}\p{N}]+/gu) ?? []
}

/** Dice coefficient over word multisets: 1 when the same words appear as often, 0 when none are shared. */
export function textSimilarity(a, b) {
  const wa = words(a)
  const wb = words(b)
  if (!wa.length && !wb.length) return 1
  const count = new Map()
  for (const w of wa) count.set(w, (count.get(w) ?? 0) + 1)
  let common = 0
  for (const w of wb) {
    const n = count.get(w)
    if (n) { common++; count.set(w, n - 1) }
  }
  return (2 * common) / (wa.length + wb.length)
}

/**
 * The part of an HTML fragment a visitor sees without opening anything: no content of closed
 * <details> (the summary stays), closed dialogs, hidden elements or templates.
 */
export function shownHtml(html) {
  if (!html || !/<(details|dialog|template)|\shidden/i.test(html)) return html ?? ''
  const $ = load(html)
  $('template, [hidden], dialog:not([open])').remove()
  $('details:not([open])').each((_, d) => { $(d).children().not('summary').remove() })
  return $.root().html() ?? ''
}

const norm = (s) => words(s).join(' ')

/**
 * x with two neighbours joined where only the joined text is in y: an old <h2> of two spans
 * («Our impact» «Double bottom line») that the new page shows as a heading and a line.
 */
function joinSplit(x, y) {
  const inY = new Set(y)
  const out = []
  for (let j = 0; j < x.length; j++) {
    const two = j + 1 < x.length ? `${x[j]} ${x[j + 1]}` : ''
    if (two && inY.has(two) && !inY.has(x[j])) { out.push(two); j++ } else out.push(x[j])
  }
  return out
}

/** Longest common subsequence of two string lists, as the matched pairs of indexes. */
function lcs(a, b) {
  const m = a.length
  const n = b.length
  const t = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const pairs = []
  for (let i = 0, j = 0; i < m && j < n; ) {
    if (a[i] === b[j]) { pairs.push([i, j]); i++; j++ } else if (t[i + 1][j] >= t[i][j + 1]) i++
    else j++
  }
  return pairs
}

/**
 * Headings in order, by text (levels may differ: the kit gives the first section the h1).
 * When the old page had no h1, a new h1 with text of its own is not extra: a page needs one for
 * screen readers (a wordmark, say). A heading split in two (or two joined) is matched by its text.
 * Score: matched / the longer list; missing are old headings not found in order.
 */
export function headingScore(oldHeadings, newHeadings) {
  const oldH1 = oldHeadings.some((h) => h.level === 1)
  let a = oldHeadings.map((h) => norm(h.text)).filter(Boolean)
  const inA = new Set(a)
  let b = newHeadings.filter((h) => oldH1 || h.level !== 1 || inA.has(norm(h.text))).map((h) => norm(h.text)).filter(Boolean)
  b = joinSplit(b, a)
  a = joinSplit(a, b)
  if (!a.length && !b.length) return { score: 1, missing: [], extra: [] }
  const pairs = lcs(a, b)
  const matchedA = new Set(pairs.map(([i]) => i))
  const matchedB = new Set(pairs.map(([, j]) => j))
  return { score: pairs.length / Math.max(a.length, b.length), missing: a.filter((_, i) => !matchedA.has(i)), extra: b.filter((_, j) => !matchedB.has(j)) }
}

/**
 * An image's file name without what CMSs add: the extension, a size (-1600x900), a retina or
 * WordPress suffix (@2x, -scaled, -e1690000000), and a number added to keep names unique (-1).
 */
export function imageKey(src) {
  let name
  try { name = decodeURIComponent(path.posix.basename(new URL(src, 'http://x').pathname)) } catch { return '' }
  name = name.toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '')
  for (let i = 0; i < 3; i++) name = name.replace(/(-\d+x\d+|@\dx|-scaled|-e\d{9,}|-\d{1,3})$/, '')
  return name
}

/**
 * Old images found on the new page, by file name (see imageKey) or by the same alt text. spare:
 * the new page's images no old one matched, for matchPictures.
 */
export function matchImages(oldImages, newImages) {
  const keep = (i) => i.src && !i.src.startsWith('data:')
  // A picture shown twice (a lazy image and its <noscript> copy, or the same file at two sizes) is one picture.
  const olds = [...new Map(oldImages.filter(keep).map((i) => [imageKey(i.src) || i.src, i])).values()]
  const pool = newImages.filter(keep).map((i) => ({ src: i.src, key: imageKey(i.src), alt: norm(i.alt), used: false }))
  const missing = []
  for (const o of olds) {
    const key = imageKey(o.src)
    const alt = norm(o.alt)
    const hit = pool.find((p) => !p.used && ((key && p.key === key) || (alt && p.alt === alt)))
    if (hit) hit.used = true
    else missing.push(o.src)
  }
  return { score: olds.length ? (olds.length - missing.length) / olds.length : 1, missing, spare: [...new Set(pool.filter((p) => !p.used).map((p) => p.src))], total: olds.length }
}

/**
 * An image CDN address for the whole picture: without its crop (rect, crop) and the size the page
 * asked for (a fallback src can ask for 800×1), at 640 wide when it set a size.
 */
export function uncropped(src) {
  try {
    const u = new URL(src)
    const sized = ['w', 'h', 'width', 'height'].some((k) => u.searchParams.has(k))
    for (const k of ['rect', 'crop', 'w', 'h', 'width', 'height', 'fit']) u.searchParams.delete(k)
    if (sized) u.searchParams.set('w', '640')
    return u.href
  } catch { return src }
}

/** Pictures this far apart or closer (bits of 64, see pictureDistance) are the same picture. */
export const SAME_PICTURE = 6

// Neighbouring cells closer than this in grey (of 255) are a tie, not a difference: in the white
// around a logo, resizing and compression alone tip such pairs either way.
const FLAT = 2

/**
 * How far apart two pictures are, in bits of 64: each is a small grey copy { w, h, grey } (one byte
 * per pixel, see THUMB in qc.js). One may be a crop of the other in another shape (an upright 3:4
 * cut from a landscape photo): the smaller shape is slid across the larger picture and the closest
 * place counts.
 */
export function pictureDistance(a, b) {
  return Math.min(cropDistance(a, b), cropDistance(b, a))
}

// b's whole frame against the windows of a in b's shape, as large as a allows, along the free axis.
function cropDistance(a, b) {
  const target = dhash(b, 0, 0, b.w, b.h)
  const ratio = b.w / b.h
  let ww = a.w
  let wh = a.w / ratio
  if (wh > a.h) { wh = a.h; ww = a.h * ratio }
  const steps = 16
  let best = Infinity
  for (let i = 0; i <= steps; i++) best = Math.min(best, bitsApart(dhash(a, ((a.w - ww) * i) / steps, ((a.h - wh) * i) / steps, ww, wh), target))
  return best
}

// A difference hash of a window: 9×8 cells of average grey, one difference per pair of neighbours.
function dhash(img, x0, y0, ww, wh) {
  const cell = (cx, cy) => {
    const xa = Math.floor(x0 + (cx * ww) / 9)
    const xb = Math.max(xa + 1, Math.floor(x0 + ((cx + 1) * ww) / 9))
    const ya = Math.floor(y0 + (cy * wh) / 8)
    const yb = Math.max(ya + 1, Math.floor(y0 + ((cy + 1) * wh) / 8))
    let sum = 0
    let n = 0
    for (let y = ya; y < Math.min(yb, img.h); y++) for (let x = xa; x < Math.min(xb, img.w); x++) { sum += img.grey[y * img.w + x]; n++ }
    return n ? sum / n : 0
  }
  const diffs = []
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) diffs.push(cell(x, y) - cell(x + 1, y))
  return diffs
}

// The bits (left brighter than right) that differ, leaving out those that differ only by a tie.
const bitsApart = (a, b) => a.reduce((d, da, i) => d + ((da > 0) !== (b[i] > 0) && Math.abs(da - b[i]) > FLAT ? 1 : 0), 0)

/**
 * Old images that are on the new page under another name: an old one counts as found when a spare
 * new one shows the same picture, whole or cropped (see pictureDistance). The old picture is read
 * whole, without its CDN crop (see uncropped). thumbs: address → { w, h, grey }, or null when it
 * could not be read.
 */
export function matchPictures(missing, spare, thumbs) {
  // The closest pairs first, so a near miss cannot take the picture another old one shows.
  const pairs = []
  for (const src of missing) {
    const img = thumbs.get(uncropped(src))
    if (!img) continue
    for (const s of spare) {
      const other = thumbs.get(s)
      const d = other ? pictureDistance(other, img) : Infinity
      if (d <= SAME_PICTURE) pairs.push({ src, s, d })
    }
  }
  const found = new Set()
  const used = new Set()
  for (const p of pairs.sort((a, b) => a.d - b.d)) {
    if (found.has(p.src) || used.has(p.s)) continue
    found.add(p.src)
    used.add(p.s)
  }
  return missing.filter((src) => found.has(src))
}

/**
 * Where a link really goes: an Outlook «safe link» as the address it wraps, «https://https//x»
 * (a scheme typed twice) as https://x, and «www.x.no» typed without https:// (which a browser reads
 * as a path on the page's own site) as https://www.x.no.
 */
function realHref(href) {
  let u
  try { u = new URL(href) } catch { return href }
  const wrapped = /(^|\.)safelinks\.protection\.outlook\.com$/i.test(u.hostname) && u.searchParams.get('url')
  if (wrapped) return realHref(wrapped)
  if ((u.hostname === 'https' || u.hostname === 'http') && u.pathname.startsWith('//')) return `${u.hostname}:${u.pathname}${u.search}${u.hash}`
  const typed = u.pathname.match(/\/(www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+)\/?$/i)
  if (typed) return `https://${typed[1]}`
  return href
}

/** A link as a comparable key: site paths without trailing slash, other links as given. */
function linkKey(href, origin) {
  let u
  try { u = new URL(realHref(href)) } catch { return null }
  if (u.protocol === 'mailto:' || u.protocol === 'tel:') return u.href.toLowerCase()
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  const host = u.hostname.replace(/^www\./, '')
  const own = host === new URL(origin).hostname.replace(/^www\./, '')
  const p = (u.pathname.replace(/\/+$/, '') || '/') + u.search
  return own ? `site:${p}` : `ext:${host}${p}`
}

/**
 * A link to a document (PDF, Word, Excel …) as its file name, lower case, without the id a CMS put
 * in front when it was uploaded (a UUID, or 16 letters and digits, then _): uploaded again, the same
 * file gets a new one. Else null.
 */
function documentName(href) {
  try {
    const p = new URL(realHref(href)).pathname
    if (!DOCUMENT.test(p)) return null
    const name = decodeURIComponent(path.posix.basename(p))
    const id = name.match(/^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[A-Za-z0-9_-]{16})_./i)
    const upload = id && (id[1].includes('-') ? /^[0-9a-f-]{36}$/i.test(id[1]) : /[A-Z]/.test(id[1]) && /[a-z]/.test(id[1]) && /\d/.test(id[1]))
    return (upload ? name.slice(id[1].length + 1) : name).toLowerCase()
  } catch { return null }
}

/**
 * Old links found on the new page. A link to the old site counts when the new page links to the
 * same path, or to where the new site moved it (moved: old path → new path); a link to a document
 * when the new page links to a document of the same file name. Links to the page itself (self: its
 * old path, as «#» links are) are left out, and so are links to old pages that now go to it (tag
 * lists merged into this list) and to old pages that were already gone when crawled (dead: their
 * paths, without trailing slash).
 */
export function matchLinks(oldLinks, newLinks, { oldOrigin, newOrigin, moved = new Map(), self, dead = new Set() }) {
  const have = new Set(newLinks.map((h) => linkKey(h, newOrigin)).filter(Boolean))
  const docs = new Set(newLinks.map(documentName).filter(Boolean))
  const own = self === undefined ? undefined : self.replace(/\/+$/, '') || '/'
  const ownNew = own && (moved.get(own) ?? own)
  const missing = []
  let total = 0
  for (const href of new Set(oldLinks)) {
    const key = linkKey(href, oldOrigin)
    if (!key || (own && (key === `site:${own}` || (key.startsWith('site:') && moved.get(key.slice(5)) === ownNew)))) continue
    if (key.startsWith('site:') && dead.has(key.slice(5))) continue
    total++
    // A document the new site hosts itself (its own storage, under any address): the same file name.
    const doc = documentName(href)
    if (doc && docs.has(doc)) continue
    if (key.startsWith('site:')) {
      const p = key.slice(5)
      const target = moved.get(p) ?? p
      if (!have.has(`site:${target}`) && !have.has(`site:${p}`)) missing.push(href)
    } else if (!have.has(key)) missing.push(href)
  }
  return { score: total ? (total - missing.length) / total : 1, missing }
}

/** Title, description, share image and canonical: what the old page had, the new one must have. */
export function metaProblems(oldPage, newPage, { expectedPath }) {
  const problems = []
  const same = (a, b) => norm(a) === norm(b)
  // Separators and the site name are written differently by every CMS: compare the words.
  if (oldPage.title && textSimilarity(oldPage.title, newPage.title ?? '') < 1) problems.push(`title «${oldPage.title}» is «${newPage.title ?? ''}»`)
  if (oldPage.description && !same(oldPage.description, newPage.description ?? '')) problems.push('description differs')
  if (oldPage.ogImage && !newPage.ogImage) problems.push('no share image (og:image)')
  if (oldPage.canonical) {
    let p = null
    try { p = newPage.canonical && (new URL(newPage.canonical).pathname.replace(/\/+$/, '') || '/') } catch {}
    const want = expectedPath.replace(/\/+$/, '') || '/'
    if (p !== want) problems.push(`canonical is ${newPage.canonical ?? 'missing'}, expected the path ${want}`)
  }
  return problems
}

/** Nav or footer links ({ label, href }, as extract writes them) as «label → path» keys, old paths translated through moved. */
export function linkListScore(oldItems, newItems, { oldOrigin, newOrigin, moved = new Map() }) {
  const key = (item, origin, translate) => {
    const k = linkKey(item.href, origin)
    if (!k) return null
    const target = k.startsWith('site:') && translate ? `site:${moved.get(k.slice(5)) ?? k.slice(5)}` : k
    return `${norm(item.label)} → ${target}`
  }
  const have = new Set(newItems.map((i) => key(i, newOrigin, false)).filter(Boolean))
  const olds = [...new Set(oldItems.map((i) => key(i, oldOrigin, true)).filter(Boolean))]
  const missing = olds.filter((k) => !have.has(k))
  return { score: olds.length ? (olds.length - missing.length) / olds.length : 1, missing }
}

/**
 * Bands to compare: the stretches between headings both pages have, in order, so a section that
 * moved down does not count as a difference all the way to the bottom.
 * @param {{text: string, y: number}[]} oldBoxes @param {{text: string, y: number}[]} newBoxes
 */
export function bands(oldBoxes, newBoxes, oldHeight, newHeight) {
  const a = oldBoxes.map((b) => norm(b.text))
  const b = newBoxes.map((x) => norm(x.text))
  const cuts = [[0, 0]]
  for (const [i, j] of lcs(a, b)) {
    const y0 = Math.round(oldBoxes[i].y)
    const y1 = Math.round(newBoxes[j].y)
    const [p0, p1] = cuts.at(-1)
    if (y0 > p0 && y1 > p1 && y0 < oldHeight && y1 < newHeight) cuts.push([y0, y1])
  }
  cuts.push([oldHeight, newHeight])
  const out = []
  for (let k = 0; k < cuts.length - 1; k++) out.push({ old: [cuts[k][0], cuts[k + 1][0]], new: [cuts[k][1], cuts[k + 1][1]] })
  return out.filter((band) => band.old[1] > band.old[0] || band.new[1] > band.new[0])
}

/** Copies rows [from, to) of src into a white image of the given height. */
function strip(src, from, to, width, height) {
  const out = new PNG({ width, height })
  out.data.fill(255)
  const w = Math.min(width, src.width)
  for (let y = 0; y < Math.min(to - from, height); y++) {
    const s = ((from + y) * src.width) * 4
    src.data.copy(out.data, y * width * 4, s, s + w * 4)
  }
  return out
}

/**
 * Pixel similarity of two full-page screenshots (PNG buffers), band by band (see bands()); the
 * shorter band of each pair is padded with white, so missing or extra height counts as different.
 * @returns {{ similarity: number, diff: Buffer, width: number, height: number }}
 */
export function visualScore(oldPng, newPng, { oldBoxes = [], newBoxes = [], threshold = 0.1 } = {}) {
  const a = PNG.sync.read(oldPng)
  const b = PNG.sync.read(newPng)
  const width = Math.min(a.width, b.width)
  const parts = bands(oldBoxes, newBoxes, a.height, b.height)
  let differing = 0
  let total = 0
  const diffs = []
  for (const band of parts) {
    const h = Math.max(band.old[1] - band.old[0], band.new[1] - band.new[0])
    if (h <= 0) continue
    const sa = strip(a, band.old[0], band.old[1], width, h)
    const sb = strip(b, band.new[0], band.new[1], width, h)
    const d = new PNG({ width, height: h })
    differing += pixelmatch(sa.data, sb.data, d.data, width, h, { threshold, alpha: 0.2 })
    total += width * h
    diffs.push(d)
  }
  const height = diffs.reduce((s, d) => s + d.height, 0)
  const out = new PNG({ width, height: Math.max(height, 1) })
  let y = 0
  for (const d of diffs) { d.data.copy(out.data, y * width * 4); y += d.height }
  return { similarity: total ? 1 - differing / total : 1, diff: PNG.sync.write(out), width, height }
}
