// Rules that turn one section of an old page into one Site Kit block, with a confidence. Pure
// functions over cheerio, tested section by section (test/map-rules.test.js). What no rule places
// with confidence becomes a todo for the user's own Claude.
import { load } from './html.js'
import { DOCUMENT } from './signals.js'

const KEEP_ATTR = { a: ['href'], img: ['src', 'alt'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan', 'scope'], figure: ['data-video'] }
const DROP = 'script, style, noscript, template, iframe, form, svg, button, input, select, textarea, nav, [aria-hidden=true]'
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Text with a space between elements: «2011 Founded», not «2011Founded» as cheerio's .text() gives. */
export function txt($, x) {
  const out = []
  const walk = (n) => {
    if (n.type === 'text') out.push(n.data)
    else if (n.children && !['script', 'style', 'noscript', 'template'].includes(n.name)) for (const c of n.children) walk(c)
  }
  for (const n of $(x).toArray()) walk(n)
  return clean(out.join(' '))
}
const YEAR = /^(1[89]\d\d|20\d\d)\b/
const NUMBER = /^[^\p{L}]{0,2}\d[\d\s.,]*\s*(%|\+|k|m|kr|nok|år|years?)?$/iu

/** The sections of a page: the children of main (below any single wrapper), split at h2 when it is one flat block of text. */
export function sectionsOf(mainHtml) {
  const $ = load(mainHtml)
  let box = $('main').first()
  if (!box.length) box = $.root()
  while (box.children().length === 1 && box.children().first().children().length) box = box.children().first()
  const filled = (el) => txt($, $(el)) || $(el).is('img, iframe, video, form, table') || $(el).find('img, iframe, video, form, table, input').length
  // A wrapper around the page's sections (beside a top band, say) gives its sections.
  const sectionsIn = (el) => {
    let inner = el
    while ($(inner).children().length === 1) inner = $(inner).children()[0]
    const kids = $(inner).children().toArray()
    return kids.filter((k) => k.tagName === 'section').length >= 2 ? kids.filter(filled) : [el]
  }
  let parts = box.children().toArray().filter(filled).flatMap(sectionsIn)
  // A flat page (headings and paragraphs side by side): one section per h2.
  if (parts.length > 3 && parts.every((el) => /^(h[1-6]|p|ul|ol|blockquote|figure|img|table|div|dl|hr)$/.test(el.tagName))) {
    const groups = []
    for (const el of parts) { if (el.tagName === 'h2' || !groups.length) groups.push([]); groups.at(-1).push(el) }
    if (groups.length > 1) return { $, sections: groups.map((g) => ({ els: g })) }
  }
  parts = parts.slice(0, 80)
  return { $, sections: parts.map((el) => ({ els: [el] })) }
}

/**
 * The address of a video embedded in text: a YouTube or Vimeo iframe, or a picture of it that loads
 * the player on click (lite-youtube, .yt-lite, data-youtube-id). Undefined when there is no usable one.
 */
export function videoUrlOf($el) {
  const yt = (id) => (/^[\w-]{11}$/.test(id ?? '') ? `https://www.youtube.com/watch?v=${id}` : undefined)
  const src = String($el.attr('src') ?? $el.attr('data-src') ?? '')
  if ($el.is('iframe')) {
    const id = src.match(/(?:youtube(?:-nocookie)?\.com\/embed\/|youtu\.be\/)([\w-]{11})/)?.[1]
    if (id) return yt(id)
    const vimeo = src.match(/player\.vimeo\.com\/video\/(\d+)|vimeo\.com\/(\d+)/)
    return vimeo ? `https://vimeo.com/${vimeo[1] ?? vimeo[2]}` : undefined
  }
  const id = $el.attr('videoid') ?? $el.attr('data-youtube-id') ?? $el.attr('data-id')
  if (id) return yt(id)
  // A lite player shows YouTube's picture of the video as its background.
  const thumb = YT_THUMB.exec(String($el.attr('style') ?? '').match(/url\(["']?([^"')]+)/)?.[1] ?? '')
  return thumb ? yt(thumb[1]) : undefined
}

/** HTML for a rich text field: content tags only, links made relative to the old site, no handlers. */
export function richHtml($, els, { oldOrigin } = {}) {
  const frag = load('<div id="x"></div>')
  const host = frag('#x')
  for (const el of els) host.append($.html(el))
  // A video in the text stays a video: <figure data-video>, which the import makes a video in the text.
  host.find('iframe, lite-youtube, [data-youtube-id], .yt-lite').each((_, el) => {
    const url = videoUrlOf(frag(el))
    if (url) frag(el).replaceWith(`<figure data-video="${url}"></figure>`)
  })
  host.find(DROP).remove()
  host.find('*').each((_, el) => {
    const keep = KEEP_ATTR[el.tagName] ?? []
    // A lazy image keeps its address in data-src until a script swaps it in.
    if (el.tagName === 'img' && !frag(el).attr('src') && frag(el).attr('data-src')) frag(el).attr('src', frag(el).attr('data-src'))
    for (const name of Object.keys(el.attribs ?? {})) if (!keep.includes(name)) frag(el).removeAttr(name)
    // Images by their full address, so the import can fetch them.
    if (el.tagName === 'img' && oldOrigin) { try { frag(el).attr('src', new URL(String(frag(el).attr('src') ?? ''), oldOrigin).href) } catch {} }
    if (el.tagName === 'a' && oldOrigin) {
      const href = String(frag(el).attr('href') ?? '')
      try { const u = new URL(href, oldOrigin); if (u.origin === oldOrigin) frag(el).attr('href', u.pathname + u.search + u.hash) } catch {}
    }
  })
  // Wrappers without meaning go; their content stays.
  host.find('div, span, section, article').each((_, el) => { frag(el).replaceWith(frag(el).contents()) })
  // Whitespace between tags is kept: between inline elements it separates words.
  return clean(host.html())
}

/**
 * A hero's small text above the h1 (eyebrow) and its lead below it. The small text can be a link of
 * its own (a case study's «Case studies» leading to the list): eyebrowHref is where it leads. A
 * button or a back link («← All videos») is no small text.
 */
function heroTexts($, $all) {
  const label = (n) => n.tagName !== 'a' || (!$(n).closest('p').length && !/\b(btn|button|cta)\b/i.test(String($(n).attr('class') ?? '')) && !/^[←‹«<]/.test(txt($, n)))
  const nodes = $all.find('h1, p, a').toArray().filter(label)
  const h1 = nodes.findIndex((n) => n.tagName === 'h1')
  const before = nodes.slice(0, h1).filter((n) => { const t = txt($, n); return t && t.length <= 60 }).at(-1)
  const after = nodes.slice(h1 + 1).filter((n) => n.tagName === 'p').map((n) => txt($, n)).find((t) => t.length > 0)
  const link = !before ? null : before.tagName === 'a' ? $(before) : $(before).closest('a[href]').length ? $(before).closest('a[href]') : $(before).find('a[href]').filter((_, a) => txt($, a) === txt($, before)).first()
  const href = link?.attr('href')
  return { ...(before ? { eyebrow: txt($, before) } : {}), ...(href ? { eyebrowHref: href } : {}), ...(after ? { text: after } : {}) }
}

/** A description list's label and value pairs (dt and the dd after it). */
function factsOf($, dl) {
  return dl.find('dt').toArray().map((dt) => ({ label: txt($, dt), value: txt($, $(dt).nextAll('dd').first()) })).filter((f) => f.label && f.value)
}

/** Children that repeat: same tag and first class, at least two. */
function repeated($, el) {
  const kids = $(el).children().toArray()
  const sig = (k) => `${k.tagName}.${String($(k).attr('class') ?? '').split(/\s+/)[0]}`
  const counts = new Map()
  for (const k of kids) counts.set(sig(k), (counts.get(sig(k)) ?? 0) + 1)
  const [best, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? []
  if (n >= 2) return kids.filter((k) => sig(k) === best)
  // One level down (a list inside a wrapper).
  for (const k of kids) { const r = repeated($, k); if (r.length >= 2) return r }
  return []
}

const firstText = ($, el, sel) => txt($, $(el).find(sel).first())

/**
 * A section of several lists, each under a heading of its own (a team page's board, management and
 * committees): [heading, list] pairs (a heading alone where its list is empty), when the section
 * is nothing else; else none.
 */
function headedLists($, el) {
  let box = el
  while ($(box).children().length === 1) box = $(box).children()[0]
  const kids = $(box).children().toArray()
  const headingOnly = (k) => { const h = $(k).is('h2, h3, h4') ? $(k) : $(k).find('h2, h3, h4'); return h.length === 1 && txt($, h) && txt($, h) === txt($, $(k)) }
  const pairs = []
  for (let i = 0; i < kids.length; i++) {
    if (!headingOnly(kids[i])) return []
    // A heading with no list under it (an empty group) stays a heading of its own.
    const list = kids[i + 1] && !headingOnly(kids[i + 1]) ? kids[++i] : null
    if (list && repeated($, list).length < 2) return []
    pairs.push(list ? [kids[i - 1], list] : [kids[i]])
  }
  return pairs.filter((g) => g.length === 2).length >= 2 ? pairs : []
}
/** A person's name: two to five words, each capitalised or a particle (van, de, af …), no digits. */
const NAME = /^\p{Lu}[\p{L}'’.-]*(?:\s+(?:\p{Lu}[\p{L}'’.-]*|van|von|de|der|den|da|di|du|la|le|af|al|bin|el)){1,4}$/u

/** An image that is a logo: named so, an SVG, or wide and low. Logos are shown whole, never cropped. */
const isLogo = ($, i) => {
  const src = String($(i).attr('src') ?? $(i).attr('data-src') ?? '')
  const w = Number($(i).attr('width')), h = Number($(i).attr('height'))
  return /logo/i.test(`${src} ${$(i).attr('alt') ?? ''} ${$(i).attr('class') ?? ''}`) || /\.svg(\?|$)/i.test(src) || (w > 0 && h > 0 && w / h >= 2)
}

/**
 * A block's look from the old site (src/lib/looks.ts in the kit), or null for the site default.
 * `m` is the section's measured repeated items from style.json: columns, border, fill, grey logos;
 * `columns` the number of columns the section's headings start in.
 */
export function lookFor(blockType, m, { noImages = false, logos = false, columns = null } = {}) {
  if (blockType === 'stats') return !m ? null : m.border === 'box' || m.filled ? 'boxed' : m.border === 'top' ? 'ruled' : 'plain'
  if (blockType === 'articleFeed') return noImages ? 'list' : (columns ?? m?.columns) === 2 ? 'editorial' : null
  if (blockType === 'logoWall') return m?.grey || m?.filled ? 'tiles' : null
  if (blockType === 'cards') return logos || m?.grey ? 'logo' : null
  if (blockType === 'imageGrid') return m?.small ? 'icons' : null
  return null
}

// A kit with block looks (and the wordmark hero, which came with them). An older kit gets neither.
const hasLooks = (ctx) => ctx.has('stats', ['look'])
const withLook = (block, look, ctx) => (look && ctx.has(block.blockType, ['look']) ? { ...block, look } : block)
const img = ($, el) => { const i = $(el).find('img').first(); return i.length ? { src: i.attr('src') || i.attr('data-src') || '', alt: clean(i.attr('alt')) } : null }
/**
 * The link around a grid picture (or in its item), named by the picture's alt text, for a kit
 * whose grid pictures take a link. A link that opened in a new tab still does.
 */
const gridLink = ($, el, ctx) => {
  if (!ctx.has('imageGrid', ['images.link'])) return {}
  const a = [$(el).closest('a[href]'), $(el).find('a[href]')].find((x) => x.length)?.first()
  if (!a) return {}
  const alt = (a.is('img') ? a : a.find('img')).toArray().map((i) => clean($(i).attr('alt'))).find(Boolean)
  const label = alt || clean(a.attr('aria-label')) || clean(a.attr('title'))
  return { link: { ...ctx.link(a.attr('href'), label), ...(a.attr('target') === '_blank' ? { newTab: true } : {}) } }
}
/** An image's address; a lazy image keeps it in data-src. */
const srcOf = (i) => i.attribs?.src || i.attribs?.['data-src'] || ''
/** A picture's width over height: its attributes, else an image CDN's w and h in the address. */
const ratioOf = (i) => {
  const w = Number(i?.attribs?.width), h = Number(i?.attribs?.height)
  if (w > 0 && h > 0) return w / h
  try {
    const u = new URL(srcOf(i ?? {}), 'https://x.invalid')
    const [uw, uh] = [Number(u.searchParams.get('w')), Number(u.searchParams.get('h'))]
    return uw > 0 && uh > 0 ? uw / uh : null
  } catch {
    return null
  }
}
/** A grid of photos that are all square keeps that shape, in a kit with the square look. */
const squareGrid = (imgs, ctx) => (imgs.length && ctx.has('imageGrid', ['look=square']) && imgs.every((i) => Math.abs((ratioOf(i) ?? 0) - 1) < 0.03) ? 'square' : null)
/** YouTube's picture of a video, shown until a click loads the player. */
const YT_THUMB = /^https?:\/\/(?:i\d?\.ytimg\.com|img\.youtube\.com)\/vi(?:_webp)?\/([\w-]{11})\//
const TAG_LINK = 'a[href*="/tag/"], a[rel~="tag"]'
const dropHeading = (html, heading) => (heading ? html.replace(new RegExp(`<h[23]>${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</h[23]>`), '') : html)

/**
 * One section → { block, after?, confidence, why } (block null for a gap; `after`: blocks that follow it). ctx.media(src, alt) gives a
 * media ref, ctx.link(href, label) a link field, ctx.person(p) and ctx.document(d) refs,
 * ctx.has(blockType) whether the kit has a block, and ctx.first whether this is the page's top.
 */
export function classify($, section, ctx) {
  const els = section.els
  const el = els.length === 1 ? els[0] : null
  const $all = $(els)
  const text = txt($, $all)
  const heading = txt($, $all.find('h2, h3').first()) || (els[0]?.tagName?.match(/^h[23]$/) ? txt($, $(els[0])) : '')
  // An image inside a paragraph or list item with words is part of the text.
  const imgs = $all.find('img').toArray().filter((i) => !$(i).closest('p, li').length || !txt($, $(i).closest('p, li')))
  const mediaRef = (i) => (i ? ctx.media(srcOf(i) || i.src || '', i.attribs?.alt ?? i.alt ?? '') : undefined)

  if ($all.find('form').length || els.some((e) => e.tagName === 'form')) return { block: null, confidence: 1, why: 'a form (add it under forms, or list it as a gap when it must send e-mail or take payment)' }
  const frame = $all.find('iframe').first()
  if (frame.length) {
    const src = String(frame.attr('src') ?? '')
    if (/youtube\.com|youtu\.be|vimeo\.com/.test(src)) return { block: { blockType: 'video', ...(heading ? { heading } : {}), url: src }, confidence: 0.9, why: 'video' }
    if (/google\.[a-z.]+\/maps/.test(src)) return { block: { blockType: 'embed', ...(heading ? { heading } : {}), provider: 'google-maps', url: src, title: heading || 'Kart', height: Number(frame.attr('height')) || 400 }, confidence: 0.9, why: 'map' }
    return { block: null, confidence: 1, why: `an embedded page from ${src.slice(0, 80)} (no block: a gap, or an embed the kit supports)` }
  }
  if (ctx.first && $all.find('h1').length) {
    const media = imgs[0] ? mediaRef(imgs[0]) : undefined
    const links = $all.find('a').toArray().filter((a) => /\b(btn|button|cta)\b/i.test(String($(a).attr('class') ?? ''))).slice(0, 2)
    // The picture before the title: picture on the left, the text beside it (kits with the facts row have that hero).
    const pictureFirst = media && $all.find('img, h1').toArray()[0] === imgs[0] && ctx.has('facts', ['look'])
    // Label and value pairs at the top (a case's client, country, year) follow the hero as a row of facts.
    const facts = ctx.has('facts', ['items']) ? factsOf($, $all.find('dl').first()) : []
    const { eyebrowHref, ...texts } = heroTexts($, $all)
    const eyebrowLink = eyebrowHref && ctx.has('hero', ['eyebrowLink']) ? ctx.link(eyebrowHref, '') : null
    if (eyebrowLink) delete eyebrowLink.label
    return {
      block: {
        blockType: 'hero', variant: media ? (ctx.backgroundImage ? 'image' : pictureFirst ? 'aside' : 'split') : (ctx.displayPx ?? 0) >= 80 && hasLooks(ctx) ? 'wordmark' : 'text', heading: firstText($, $all, 'h1'),
        ...texts, ...(eyebrowLink ? { eyebrowLink } : {}), ...(media ? { media: { $media: media } } : {}),
        ...(links.length ? { links: links.map((a) => ({ link: ctx.link($(a).attr('href'), txt($, $(a))) })) } : {}),
      },
      ...(facts.length >= 2 ? { after: [withLook({ blockType: 'facts', items: facts }, 'row', ctx)] } : {}),
      confidence: 0.85, why: 'the top of the page with its h1',
    }
  }
  const details = $all.find('details').toArray()
  if (details.length >= 2) {
    return { block: { blockType: 'accordion', ...(heading ? { heading } : {}), items: details.map((d) => ({ title: txt($, $(d).find('summary').first()), content: { $html: richHtml($, $(d).children().not('summary').toArray(), ctx) } })) }, confidence: 0.9, why: 'questions and answers (details)' }
  }
  // The kit's table block: a caption (required, read aloud), a header row, and rows of cells.
  if ($all.find('table').length && ctx.has('table', ['caption', 'header', 'rows'])) {
    const t = $all.find('table').first()
    const rows = t.find('tr').toArray().map((tr) => ({ th: $(tr).children('th').length === $(tr).children().length, cells: $(tr).children('th, td').toArray().map((c) => txt($, c)) }))
    const head = rows[0]?.th ? rows.shift().cells : []
    const caption = txt($, t.find('caption')) || heading || 'Tabell'
    return { block: { blockType: 'table', caption, ...(head.length ? { header: head.map((text) => ({ text })) } : {}), rows: rows.map((r) => ({ cells: r.cells.map((text) => ({ text })) })) }, confidence: 0.8, why: 'a table' }
  }
  const quote = $all.find('blockquote').first()
  // One quote only: several side by side are testimonials (below).
  if (quote.length && $all.find('blockquote').length === 1 && txt($, quote).length > 10 && text.length < txt($, quote).length * 1.6 + 60) {
    const cap = $all.find('figcaption, cite, footer').first()
    const parts = cap.children().toArray().map((c) => txt($, c)).filter(Boolean)
    const author = (parts[0] ?? txt($, cap)).replace(/^[–—-]\s*/, '')
    quote.find('cite, footer').remove()
    return { block: { blockType: 'quote', quote: txt($, quote), ...(author ? { author } : {}), ...(parts[1] ? { role: parts[1] } : {}) }, confidence: 0.85, why: 'a quote' }
  }
  // One block per heading and its list, the first here and the others after it.
  const groups = el ? headedLists($, el) : []
  if (groups.length) {
    const rs = groups.map((g) => classify($, { els: [$('<div></div>').append($(g).clone())[0]] }, { ...ctx, first: false }))
    if (rs.every((r) => r.block)) return { ...rs[0], confidence: Math.min(...rs.map((r) => r.confidence)), why: `${rs.length} lists, each under its heading: ${rs.map((r) => r.why).join('; ')}`, after: [...(rs[0].after ?? []), ...rs.slice(1).flatMap((r) => [r.block, ...(r.after ?? [])])] }
  }
  const items = el ? repeated($, el) : []
  if (items.length >= 2) {
    // A heading inside one of the items is that item's title, not the section's.
    const firstH = $all.find('h2, h3')[0]
    const head = firstH && items.some((it) => it === firstH || $.contains(it, firstH)) ? '' : heading
    const texts = items.map((it) => txt($, $(it)))
    const short = (it) => (txt($, $(it).find('strong, b, h3, h4, .number, [class*=number], [class*=value]').first()) || txt($, $(it).children().first()))
    if (items.every((it) => NUMBER.test(short(it))) && texts.every((t) => t.length < 120)) {
      return { block: withLook({ blockType: 'stats', ...(head ? { heading: head } : {}), items: items.map((it) => { const v = short(it); return { value: v, label: clean(txt($, it).replace(v, '')) } }) }, lookFor('stats', ctx.items), ctx), confidence: 0.75, why: 'figures with labels' }
    }
    if (items.every((it) => YEAR.test(txt($, $(it))))) {
      return { block: { blockType: 'timeline', ...(head ? { heading: head } : {}), items: items.map((it) => { const t = txt($, $(it)); const year = YEAR.exec(t)[1]; const title = firstText($, it, 'h3, h4, strong') || t.replace(year, '').slice(0, 80); return { year, title, text: clean(t.replace(year, '').replace(title, '')) } }) }, confidence: 0.75, why: 'dated steps' }
    }
    const articleLinks = items.filter((it) => $(it).find('a[href]').toArray().some((a) => ctx.isArticle?.($(a).attr('href'))))
    if (articleLinks.length === items.length) {
      // The picture the list shows for each article: map gives it to the article when it is not its main picture.
      for (const it of items) {
        const i = img($, it)
        const a = $(it).find('a[href]').toArray().find((x) => ctx.isArticle?.($(x).attr('href')))
        if (i?.src && a) ctx.cardImage?.($(a).attr('href'), i.src, i.alt)
      }
      const look = lookFor('articleFeed', ctx.items, { noImages: items.every((it) => !$(it).find('img').length), columns: ctx.columns })
      return { block: withLook({ blockType: 'articleFeed', ...(head ? { heading: head } : {}), kind: 'all', limit: items.length }, look, ctx), confidence: 0.85, why: 'a list of articles' }
    }
    // Quotes with author and role, side by side: the kit's testimonials block.
    if (items.every((it) => $(it).find('blockquote').length) && ctx.has('testimonials', ['items'])) {
      return {
        block: { blockType: 'testimonials', ...(head ? { heading: head } : {}), items: items.map((it) => { const cap = $(it).find('figcaption, cite, footer').first(); const parts = cap.children().toArray().map((c) => txt($, c)).filter(Boolean); const author = (parts[0] ?? txt($, cap)).replace(/^[–—-]\s*/, ''); return { quote: txt($, $(it).find('blockquote').first().clone().find('cite, footer').remove().end()), ...(author ? { author } : {}), ...(parts[1] ? { role: parts[1] } : {}) } }) },
        confidence: 0.8, why: 'quotes side by side',
      }
    }
    const isDoc = (a) => { try { return DOCUMENT.test(new URL(String($(a).attr('href') ?? ''), 'http://x').pathname) } catch { return false } }
    const docLinks = items.map((it) => $(it).find('a').toArray().find(isDoc)).filter(Boolean)
    if (docLinks.length === items.length) {
      return { block: { blockType: 'documents', ...(head ? { heading: head } : {}), documents: docLinks.map((a) => ({ $document: ctx.document({ href: $(a).attr('href'), title: txt($, $(a)) }) })) }, confidence: 0.8, why: 'a list of documents' }
    }
    const person = (it) => $(it).find('a[href^="mailto:"], a[href^="tel:"]').length && $(it).find('img').length
    // People by name: each card's heading is a person the CMS lists (content.json), or, without the
    // CMS, three cards or more of a name and a short role with no links but contact ones.
    const nameOf = (it) => firstText($, it, 'h2, h3, h4, strong, b')
    const known = items.length >= 2 && items.every((it) => ctx.knownPerson?.(nameOf(it)))
    const nameLike = !known && items.length >= 3 && items.every((it) => NAME.test(nameOf(it)) && txt($, $(it)).length <= 400 && $(it).find('a[href]').toArray().every((a) => /^(mailto:|tel:)|linkedin\.com/i.test($(a).attr('href') ?? '')))
    if (known || nameLike) {
      return {
        block: { blockType: 'people', ...(head ? { heading: head } : {}), people: items.map((it) => ({ $person: ctx.person({ name: nameOf(it), role: firstText($, it, 'p, em, small'), email: String($(it).find('a[href^="mailto:"]').attr('href') ?? '').replace(/^mailto:/, ''), image: img($, it) }) })), layout: 'grid' },
        confidence: known ? 0.9 : 0.6, why: known ? 'people the CMS lists' : 'names with a role: people?',
      }
    }
    if (items.every(person)) {
      return {
        block: { blockType: 'people', ...(head ? { heading: head } : {}), people: items.map((it) => ({ $person: ctx.person({ name: firstText($, it, 'h3, h4, strong, b') || txt($, $(it)).split(' ').slice(0, 2).join(' '), role: firstText($, it, 'p, em, small'), email: String($(it).find('a[href^="mailto:"]').attr('href') ?? '').replace(/^mailto:/, ''), phone: /\d/.test(txt($, $(it).find('a[href^="tel:"]').first())) ? txt($, $(it).find('a[href^="tel:"]').first()) : String($(it).find('a[href^="tel:"]').attr('href') ?? '').replace(/^tel:/, ''), image: img($, it) }) })), layout: 'grid' },
        confidence: 0.75, why: 'people with photo and e-mail or phone',
      }
    }
    if (items.every((it) => !txt($, $(it)) && $(it).find('img').length)) {
      // Small by its height when it has one: a lazy image without one is not taken for a logo.
      const small = (it) => { const h = Number($(it).find('img').attr('height')); return (h > 0 && h <= 120) || isLogo($, $(it).find('img').first()) }
      const blockType = items.length >= 4 && ctx.has('logoWall', ['logos']) && items.every(small) ? 'logoWall' : 'imageGrid'
      if (blockType === 'logoWall') return { block: withLook({ blockType, ...(head ? { heading: head } : {}), logos: items.map((it) => ({ image: { $media: mediaRef(img($, it)) } })) }, lookFor('logoWall', ctx.items), ctx), confidence: 0.8, why: 'a row of logos' }
      // In a column, two or three across: four pictures make two rows of two, six two rows of three.
      const across = ctx.inColumn ? (items.length % 3 === 0 ? 3 : 2) : Math.min(4, Math.max(2, items.length))
      return { block: withLook({ blockType: 'imageGrid', ...(head ? { heading: head } : {}), columns: String(across), images: items.map((it) => { const c = txt($, $(it).find('figcaption')); return { image: { $media: mediaRef(img($, it)) }, ...(c ? { caption: c } : {}), ...gridLink($, it, ctx) } }) }, lookFor('imageGrid', ctx.items) ?? squareGrid(items.map((it) => $(it).find('img')[0]), ctx), ctx), confidence: 0.8, why: 'images only' }
    }
    // Cards are alike: each starts its text with the same heading level.
    if (items.every((it) => $(it).find('h2, h3, h4').length && txt($, $(it)).length < 600) && new Set(items.map((it) => $(it).find('h2, h3, h4')[0].tagName)).size === 1) {
      const pics = items.map((it) => $(it).find('img').first()).filter((i) => i.length)
      const logos = pics.length > 0 && pics.every((i) => isLogo($, i))
      // The section's own text outside the cards is their intro.
      const intro = ctx.has('cards', ['intro']) ? clean($all.find('p').toArray().filter((p) => !items.some((it) => it === p || $.contains(it, p))).map((p) => txt($, p)).join(' ')) : ''
      return {
        block: withLook({
          blockType: 'cards', ...(head ? { heading: head } : {}), ...(intro ? { intro } : {}), columns: String(Math.min(4, Math.max(2, items.length === 4 ? 4 : items.length % 3 === 0 ? 3 : 2))),
          items: items.map((it) => { const i = img($, it); const a = $(it).find('a[href]').last(); return { title: firstText($, it, 'h2, h3, h4'), text: txt($, $(it).find('p').first()), ...(i ? { image: { $media: mediaRef(i) } } : {}), ...(a.length ? { link: ctx.link(a.attr('href'), clean(a.text()) || firstText($, it, 'h2, h3, h4')) } : {}) } }),
        }, lookFor('cards', ctx.items, { logos }), ctx),
        confidence: 0.75, why: logos ? 'repeated items with a heading each; the images are logos, shown whole' : 'repeated items with a heading each',
      }
    }
    // The same wrapper side by side, holding different things (text beside pictures, a video or
    // icons): the kit's columns, each with the block its own content makes. Text beside one plain
    // picture stays a text-and-image block (below).
    if (!ctx.inColumn && items.length <= 4 && ctx.has('columns', ['layout', 'columns'])) {
      const cols = items.map((it) => classify($, { els: [it] }, { ...ctx, first: false, inColumn: true }).block)
      const video = cols.some((b) => b?.blockType === 'video')
      if (cols.every(Boolean) && cols.some((b) => b.blockType !== 'content') && (imgs.length !== 1 || video)) {
        return { block: { blockType: 'columns', layout: ['1-1', '1-1-1', '1-1-1-1'][items.length - 2], columns: cols.map((b) => ({ blocks: [b] })) }, confidence: 0.7, why: 'different things side by side' }
      }
    }
  }
  // A video shown as its YouTube picture until clicked: the kit's video, which also loads on click.
  // Text under the picture and tag links go with it; a heading above it is the block's heading.
  const thumb = imgs.length === 1 && YT_THUMB.exec(srcOf(imgs[0]))
  if (thumb) {
    const all = $all.find('*').toArray()
    const headingFirst = heading && all.findIndex((e) => /^h[23]$/.test(e.tagName)) < all.indexOf(imgs[0])
    const tags = $all.find(TAG_LINK).toArray().map((a) => txt($, a)).filter(Boolean)
    const rest = $all.clone()
    rest.find(`img, picture, button, ${TAG_LINK}`).remove()
    const html = headingFirst ? dropHeading(richHtml($, rest.toArray(), ctx), heading) : richHtml($, rest.toArray(), ctx)
    return {
      block: {
        blockType: 'video', ...(headingFirst ? { heading } : {}), url: `https://www.youtube.com/watch?v=${thumb[1]}`,
        ...(ctx.has('video', ['poster']) ? { poster: { $media: mediaRef(imgs[0]) } } : {}),
        ...(txt($, load(html).root()) && ctx.has('video', ['richText']) ? { richText: { $html: html } } : {}),
        ...(tags.length && ctx.has('video', ['tags']) ? { tags: tags.join(', ') } : {}),
      },
      confidence: 0.8, why: 'a video shown as its YouTube picture',
    }
  }
  const textLen = text.length
  const captionLen = txt($, $all.find('figcaption')).length
  if (imgs.length >= 2 && textLen - captionLen < imgs.length * 60) {
    return { block: withLook({ blockType: 'imageGrid', ...(heading ? { heading } : {}), columns: String(Math.min(4, imgs.length)), images: imgs.map((i) => { const c = txt($, $(i).closest('figure').find('figcaption')); return { image: { $media: mediaRef(i) }, ...(c ? { caption: c } : {}), ...gridLink($, i, ctx) } }) }, squareGrid(imgs, ctx), ctx), confidence: 0.7, why: 'a group of images' }
  }
  if (imgs.length === 1 && textLen - captionLen < 15) return { block: { blockType: 'fullImage', image: { $media: mediaRef(imgs[0]) }, size: 'wide' }, confidence: 0.75, why: 'one image' }
  if (imgs.length === 1) {
    const imgFirst = $all.find('*').toArray().findIndex((e) => e.tagName === 'img') < $all.find('*').toArray().findIndex((e) => /^(h[1-6]|p)$/.test(e.tagName))
    const rest = $all.clone()
    rest.find('img, picture, figure').remove()
    // A paragraph that only held the picture goes with it.
    rest.find('p').filter((_, p) => !txt($, p)).remove()
    const textEls = rest.toArray()
    return { block: { blockType: 'textImage', ...(heading ? { heading } : {}), image: { $media: mediaRef(imgs[0]) }, imagePosition: imgFirst ? 'left' : 'right', ...(imgFirst ? {} : { imageOnMobile: 'below' }), richText: { $html: richHtml($, textEls, ctx).replace(heading ? new RegExp(`<h[23]>${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</h[23]>`) : /^$/, '') } }, confidence: 0.7, why: 'text with one image' }
  }
  if (!textLen) return { block: null, confidence: 0.3, why: 'nothing readable (decoration or something drawn by script)' }
  const plain = $all.find('*').toArray().filter((e) => !['script', 'style', 'noscript', 'template'].includes(e.tagName)).every((e) => /^(h[1-6]|p|ul|ol|li|a|strong|em|b|i|br|span|div|blockquote|small|sup|sub|hr|table|thead|tbody|tr|td|th|caption|figure|figcaption|img|picture|source|section|article|dl|dt|dd)$/.test(e.tagName))
  return { block: { blockType: 'content', richText: { $html: richHtml($, els, ctx) } }, confidence: plain ? 0.8 : 0.5, why: plain ? 'text' : 'text with elements the text block may not keep' }
}
