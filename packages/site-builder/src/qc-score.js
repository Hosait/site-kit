// Scores for qc: how closely a new page matches the old one, in content and in pixels. Pure
// functions, so each rule is tested on its own (test/qc-score.test.js).
import path from 'node:path'

import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import { load } from './html.js'
import { DOCUMENT } from './signals.js'

// A space before every tag, so <h3>Team</h3><p>Our…</p> reads «team our», not «teamour».
const plain = (textOrHtml) => (/<[a-z!/]/i.test(textOrHtml) ? load(String(textOrHtml).replace(/</g, ' <')).root().text() : String(textOrHtml ?? ''))
const WORD = /[\p{L}\p{N}]+/gu

/** Words of a text or HTML fragment: lower case, letters and digits only. */
export function words(textOrHtml) {
  return plain(textOrHtml).toLowerCase().normalize('NFC').match(WORD) ?? []
}

/**
 * What differs between two texts, in words, as a reader would put it: the longest runs of old
 * words the new text lacks, and of new words the old one did not have (at most `n` of each,
 * longest first, each cut to `maxWords`). null when the texts are too long to line up.
 */
export function wordDiff(a, b, { n = 3, maxWords = 12 } = {}) {
  const ta = plain(a).normalize('NFC').match(WORD) ?? []
  const tb = plain(b).normalize('NFC').match(WORD) ?? []
  const la = ta.map((w) => w.toLowerCase())
  const lb = tb.map((w) => w.toLowerCase())
  let s = 0
  while (s < la.length && s < lb.length && la[s] === lb[s]) s++
  let e = 0
  while (e < la.length - s && e < lb.length - s && la[la.length - 1 - e] === lb[lb.length - 1 - e]) e++
  const ma = la.slice(s, la.length - e)
  const mb = lb.slice(s, lb.length - e)
  if (ma.length * mb.length > 4_000_000) return null
  const pairs = lcs(ma, mb)
  const runs = (len, matched, tok) => {
    const out = []
    let run = []
    for (let i = 0; i <= len; i++) {
      if (i < len && !matched.has(i)) run.push(tok[s + i])
      else if (run.length) { out.push(run); run = [] }
    }
    return out.sort((x, y) => y.length - x.length).slice(0, n).map((r) => (r.length > maxWords ? `${r.slice(0, maxWords).join(' ')} …` : r.join(' ')))
  }
  return { missing: runs(ma.length, new Set(pairs.map(([i]) => i)), ta), extra: runs(mb.length, new Set(pairs.map(([, j]) => j)), tb) }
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
  const cuts = [[0, 0, 'the top of the page']]
  for (const [i, j] of lcs(a, b)) {
    const y0 = Math.round(oldBoxes[i].y)
    const y1 = Math.round(newBoxes[j].y)
    const [p0, p1] = cuts.at(-1)
    if (y0 > p0 && y1 > p1 && y0 < oldHeight && y1 < newHeight) cuts.push([y0, y1, oldBoxes[i].text])
  }
  cuts.push([oldHeight, newHeight])
  const out = []
  for (let k = 0; k < cuts.length - 1; k++) out.push({ label: cuts[k][2], old: [cuts[k][0], cuts[k + 1][0]], new: [cuts[k][1], cuts[k + 1][1]] })
  return out.filter((band) => band.old[1] > band.old[0] || band.new[1] > band.new[0])
}

// Inside a band the rows are lined up as a diff lines up text: each old row is paired with a new one
// or left unmatched, within WINDOW rows of the straight line (more where the heights differ), at
// the least cost: a pair costs how different its rows look, an unmatched row its ink plus GAP. So
// a margin a few pixels taller moves what follows without turning it red, while the order is kept:
// five cards where there were ten still count as five missing. Rows are compared by their grey in
// SEGMENTS stretches.
const WINDOW = 40
const MAX_WINDOW = 400
const SEGMENTS = 24
const GAP = SEGMENTS * 8

/** Per row, the mean grey of each of SEGMENTS stretches across the first `width` pixels. */
function rowProfiles(img, width) {
  const out = new Uint8Array(img.height * SEGMENTS)
  const seg = width / SEGMENTS
  for (let y = 0; y < img.height; y++) {
    for (let s = 0; s < SEGMENTS; s++) {
      const x0 = Math.floor(s * seg)
      const x1 = Math.max(x0 + 1, Math.floor((s + 1) * seg))
      let sum = 0
      for (let x = x0; x < x1; x++) {
        const i = (y * img.width + x) * 4
        sum += img.data[i] * 0.299 + img.data[i + 1] * 0.587 + img.data[i + 2] * 0.114
      }
      out[y * SEGMENTS + s] = sum / (x1 - x0)
    }
  }
  return out
}

/** Rows [o0, o0 + ho) of the old page and [n0, n0 + hn) of the new lined up: [i, j] pairs in order, -1 for no row. */
function alignRows(pa, o0, ho, pb, n0, hn) {
  const w = Math.min(MAX_WINDOW, WINDOW + Math.abs(hn - ho))
  const span = 2 * w + 1
  const lo = (i) => (ho ? Math.round((i * hn) / ho) : 0) - w
  const ink = (p, row) => { let t = GAP; for (let k = 0; k < SEGMENTS; k++) t += 255 - p[row * SEGMENTS + k]; return t }
  const inkA = Float64Array.from({ length: ho }, (_, i) => ink(pa, o0 + i))
  const inkB = Float64Array.from({ length: hn }, (_, j) => ink(pb, n0 + j))
  const dist = (i, j) => { let t = 0; const x = (o0 + i) * SEGMENTS; const y = (n0 + j) * SEGMENTS; for (let k = 0; k < SEGMENTS; k++) t += Math.abs(pa[x + k] - pb[y + k]); return t }
  // 1: rows paired, 2: the old row left unmatched, 3: the new row left unmatched.
  const from = new Uint8Array((ho + 1) * span)
  let prev = new Float64Array(span).fill(Infinity)
  let cur = new Float64Array(span)
  for (let k = 0; k < span; k++) {
    const j = lo(0) + k
    if (j === 0) prev[k] = 0
    else if (j > 0 && j <= hn) { prev[k] = prev[k - 1] + inkB[j - 1]; from[k] = 3 }
  }
  for (let i = 1; i <= ho; i++) {
    const l = lo(i)
    const lp = lo(i - 1)
    for (let k = 0; k < span; k++) {
      const j = l + k
      let best = Infinity
      let dir = 0
      if (j >= 0 && j <= hn) {
        const km = j - 1 - lp
        if (j >= 1 && km >= 0 && km < span && prev[km] < Infinity) { best = prev[km] + dist(i - 1, j - 1); dir = 1 }
        const ko = j - lp
        if (ko >= 0 && ko < span && prev[ko] + inkA[i - 1] < best) { best = prev[ko] + inkA[i - 1]; dir = 2 }
        if (j >= 1 && k >= 1 && cur[k - 1] + inkB[j - 1] < best) { best = cur[k - 1] + inkB[j - 1]; dir = 3 }
      }
      cur[k] = best
      from[i * span + k] = dir
    }
    ;[prev, cur] = [cur, prev]
  }
  const pairs = []
  for (let i = ho, j = hn; i > 0 || j > 0; ) {
    const dir = from[i * span + (j - lo(i))]
    if (dir === 1) pairs.push([--i, --j])
    else if (dir === 2) pairs.push([--i, -1])
    else pairs.push([-1, --j])
  }
  return pairs.reverse()
}

/**
 * Pixel similarity of two full-page screenshots (PNG buffers), band by band (see bands()), each band
 * with its rows lined up (alignRows). A row one side has and the other lacks is compared with white,
 * so missing or extra content counts and white space does not. bands: each band's heading and
 * similarity, least alike first; the difference image shows the bands as lined up.
 * @returns {{ similarity: number, diff: Buffer, width: number, height: number, bands: { label: string, old: number[], new: number[], similarity: number }[] }}
 */
export function visualScore(oldPng, newPng, { oldBoxes = [], newBoxes = [], threshold = 0.1 } = {}) {
  const a = PNG.sync.read(oldPng)
  const b = PNG.sync.read(newPng)
  const width = Math.min(a.width, b.width)
  const pa = rowProfiles(a, width)
  const pb = rowProfiles(b, width)
  let differing = 0
  let total = 0
  const diffs = []
  const scored = []
  for (const band of bands(oldBoxes, newBoxes, a.height, b.height)) {
    const ho = band.old[1] - band.old[0]
    const hn = band.new[1] - band.new[0]
    const pairs = alignRows(pa, band.old[0], ho, pb, band.new[0], hn)
    const h = pairs.length
    if (h <= 0) continue
    // The two bands row by row as lined up, white where one side has no row.
    const sa = new PNG({ width, height: h })
    const sb = new PNG({ width, height: h })
    sa.data.fill(255)
    sb.data.fill(255)
    pairs.forEach(([i, j], r) => {
      if (i >= 0) a.data.copy(sa.data, r * width * 4, (band.old[0] + i) * a.width * 4, (band.old[0] + i) * a.width * 4 + width * 4)
      if (j >= 0) b.data.copy(sb.data, r * width * 4, (band.new[0] + j) * b.width * 4, (band.new[0] + j) * b.width * 4 + width * 4)
    })
    const d = new PNG({ width, height: h })
    const bandDiff = pixelmatch(sa.data, sb.data, d.data, width, h, { threshold, alpha: 0.2 })
    differing += bandDiff
    total += width * h
    diffs.push(d)
    scored.push({ label: band.label, old: band.old, new: band.new, similarity: 1 - bandDiff / (width * h) })
  }
  const height = diffs.reduce((s, d) => s + d.height, 0)
  const out = new PNG({ width, height: Math.max(height, 1) })
  let y = 0
  for (const d of diffs) { d.data.copy(out.data, y * width * 4); y += d.height }
  return { similarity: total ? 1 - differing / total : 1, diff: PNG.sync.write(out), width, height, bands: scored.sort((x, z) => x.similarity - z.similarity) }
}
