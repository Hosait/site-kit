// style: measures the old site's look in a real browser (computed styles of headings, body text,
// containers, section spacing, buttons, cards, links, the header layout and scroll-in motion) on
// the home page and one page per template, at desktop and mobile width. Writes style.json (the
// measurements, and per template the sections' boxes and repeated items for the map step, which
// picks block looks from them) and adds Site Kit theme tokens to theme.draft.json.
import fs from 'node:fs'
import path from 'node:path'

import { defaultLaunch, openBrowser, pathOf, withGuardedPage } from './compare.js'
import { guide } from './guide.js'
import { contrast, paletteFrom, parseColor, toHex } from './theme.js'

const VIEWPORTS = [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]
const MAX_PAGES = 8
const PAGE_TIMEOUT_MS = 30_000
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))

// Runs in the page. Plain numbers (px) and strings only; the node side turns them into tokens.
export const PROBE = () => {
  const px = (v) => parseFloat(v) || 0
  const W = innerWidth
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
  const inFixed = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed') return true } return false }
  const root = document.querySelector('main') ?? document.body
  const mode = (items, key = JSON.stringify) => {
    const counts = new Map()
    for (const it of items) { const k = key(it); counts.set(k, { it, n: (counts.get(k)?.n ?? 0) + 1 }) }
    return [...counts.values()].sort((a, b) => b.n - a.n)[0]?.it ?? null
  }
  const text = (el) => {
    const cs = getComputedStyle(el)
    const stack = cs.fontFamily.split(',').map((f) => f.trim().replace(/^["']|["']$/g, ''))
    return { size: px(cs.fontSize), lineHeight: cs.lineHeight === 'normal' ? null : px(cs.lineHeight), weight: Number(cs.fontWeight) || 400, letterSpacing: cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing), transform: cs.textTransform, family: stack[0] || null, generic: stack.find((f) => /^(ui-)?(serif|sans-serif|monospace)$/.test(f)) ?? null }
  }
  const type = {}
  for (const [key, sel] of [['display', 'h1'], ['h2', 'h2'], ['h3', 'h3'], ['h4', 'h4'], ['h5', 'h5']]) {
    const els = [...root.querySelectorAll(sel)].filter((e) => visible(e) && !inFixed(e))
    if (els.length) type[key] = mode(els.map(text))
  }
  const paras = [...root.querySelectorAll('p')].filter((p) => visible(p) && !inFixed(p) && (p.textContent ?? '').trim().length > 80)
  if (paras.length) type.body = mode(paras.map(text))
  // Lead: the paragraph right after a heading, set clearly larger than the body text.
  const leads = [...root.querySelectorAll('h1 + p, h2 + p')].filter((p) => visible(p) && !inFixed(p) && type.body && px(getComputedStyle(p).fontSize) >= type.body.size * 1.15)
  if (leads.length) type.lead = mode(leads.map(text))
  // Figures: short numbers set far larger than text (16.8M, 89%, 400M+), as in a stats band.
  const figures = [...root.querySelectorAll('span, p, div, strong, b, dt, dd, h2, h3, h4')].slice(0, 4000).filter((el) =>
    el.children.length === 0 && /^[$€£]?\d[\d.,]*\s?(%|[kmb]n?)?\+?$/i.test((el.textContent ?? '').trim()) && px(getComputedStyle(el).fontSize) >= 36 && visible(el) && !inFixed(el))
  if (figures.length >= 2) type.figure = mode(figures.map(text))

  // Containers: centred blocks that are narrower than the window; text: the width of long paragraphs.
  const centred = []
  for (const el of root.querySelectorAll('div, section, article, main > *')) {
    if (centred.length > 600) break
    const r = el.getBoundingClientRect()
    if (r.width < 320 || r.width > W - 24 || r.height < 40) continue
    const cs = getComputedStyle(el)
    // The width inside its padding: Site Kit's frame adds its own side margin (the gutter).
    if (Math.abs(r.left - (W - r.right)) <= 2 && cs.maxWidth !== 'none') centred.push(Math.round(r.width - px(cs.paddingLeft) - px(cs.paddingRight)))
  }
  const containers = [...centred.reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).slice(0, 6)
  const textWidth = paras.length ? mode(paras.map((p) => Math.round(p.getBoundingClientRect().width)), String) : null
  // Side margin: how close the page's own text and pictures come to the window's left edge.
  const lefts = [...root.querySelectorAll('p, h1, h2, h3, img')].slice(0, 2000).filter((el) => !el.closest('header, footer, nav') && visible(el) && !inFixed(el))
    .map((el) => el.getBoundingClientRect()).filter((r) => r.width >= 20 && r.left >= 4).map((r) => Math.round(r.left))
  const gutter = lefts.length ? Math.min(...lefts) : null

  // A section's repeated items (figures, cards, logos, articles): the largest group of siblings that
  // share a first class (most of them: a tile may be an <a> or a <div>), with how many columns they
  // make and how they are framed.
  const itemsOf = (sec) => {
    const sig = (k) => (k.getAttribute('class') ?? '').split(/\s+/)[0] || k.tagName
    let best = null
    for (const p of [sec, ...sec.querySelectorAll('*')].slice(0, 400)) {
      const kids = [...p.children].filter(visible)
      const counts = kids.reduce((m, k) => m.set(sig(k), (m.get(sig(k)) ?? 0) + 1), new Map())
      const [top, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? []
      if (n >= 2 && n >= kids.length * 0.75 && (!best || n > best.length)) best = kids.filter((k) => sig(k) === top)
    }
    if (!best) return null
    const line = (cs, side) => px(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none'
    const cs = getComputedStyle(best[0])
    const inner = best[0].firstElementChild ? getComputedStyle(best[0].firstElementChild) : null
    const imgs = best.flatMap((k) => [...k.querySelectorAll('img')])
    const grey = (el) => /grayscale\((?!0(%|\)|\.0*\)))/.test(getComputedStyle(el).filter)
    return {
      count: best.length,
      columns: new Set(best.map((k) => Math.round(k.getBoundingClientRect().left / 8))).size,
      border: ['Top', 'Right', 'Bottom', 'Left'].every((d) => line(cs, d)) ? 'box' : line(cs, 'Top') || (inner && line(inner, 'Top')) ? 'top' : 'none',
      filled: [cs, inner].some((c) => c && c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent'),
      images: imgs.length >= best.length,
      grey: imgs.length > 0 && imgs.every((i) => grey(i) || (i.parentElement && grey(i.parentElement))),
      // Small pictures (icons, badges): drawn at most 240 px wide.
      small: imgs.length >= best.length && imgs.every((i) => { const w = i.getBoundingClientRect().width; return w > 0 && w <= 240 }),
    }
  }

  // Sections: the children of main (or of its single wrapper), with their spacing and background.
  let box = root
  while (box.children.length === 1 && box.firstElementChild.children.length) box = box.firstElementChild
  // A wrapper around the page's sections gives its sections (as sectionsOf in map-rules.js).
  const sectionsIn = (el) => {
    let inner = el
    while (inner.children.length === 1) inner = inner.firstElementChild
    const kids = [...inner.children]
    return kids.filter((k) => k.tagName === 'SECTION').length >= 2 ? kids.filter(visible) : [el]
  }
  // The space below the page's last content (text, pictures, buttons) to the end of main: on many sites
  // the gap above a closing band or the footer, made of the last section's padding and its wrappers'.
  // map gives it to the last block.
  const contentBottom = Math.max(...[...root.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, img, picture, video, iframe, button, a, td, dd, input')]
    .filter((e) => visible(e) && !inFixed(e) && e.getBoundingClientRect().height > 0).map((e) => e.getBoundingClientRect().bottom))
  const trailing = root !== document.body && Number.isFinite(contentBottom) ? Math.max(0, Math.round(root.getBoundingClientRect().bottom - contentBottom)) : 0
  const sections = [...box.children].filter(visible).flatMap(sectionsIn).slice(0, 60).map((el) => {
    const cs = getComputedStyle(el)
    const first = el.firstElementChild ? getComputedStyle(el.firstElementChild) : null
    const r = el.getBoundingClientRect()
    const inner = [...el.querySelectorAll('div')].find((d) => { const b = d.getBoundingClientRect(); return b.width > 200 && b.width < r.width - 24 && Math.abs(b.left - r.left - (r.right - b.right)) <= 2 })
    return {
      tag: el.tagName.toLowerCase(),
      y: Math.round(r.top + scrollY),
      height: Math.round(r.height),
      paddingTop: px(cs.paddingTop) || (first ? px(first.paddingTop) : 0),
      paddingBottom: px(cs.paddingBottom) || (first ? px(first.paddingBottom) : 0),
      background: cs.backgroundColor,
      backgroundImage: cs.backgroundImage !== 'none',
      fullWidth: r.width >= W - 2,
      innerWidth: inner ? Math.round(inner.getBoundingClientRect().width) : null,
      heading: (el.querySelector('h1, h2, h3')?.textContent ?? '').trim().slice(0, 120),
      // The space above the section's first heading or paragraph, when it starts its box.
      firstGap: (() => { const f = el.querySelector('h2, h3, h4, p'); return f && !f.previousElementSibling ? px(getComputedStyle(f).marginTop) : null })(),
      items: itemsOf(el),
      // Columns by where the section's headings start: two for a featured article beside a list.
      columns: new Set([...el.querySelectorAll('h2, h3, h4')].filter(visible).map((h) => Math.round(h.getBoundingClientRect().left / 8))).size,
    }
  })

  // Buttons: links and buttons that look like one (a class, or a filled background with padding).
  const candidates = [...document.querySelectorAll('a, button')].filter((el) => visible(el) && !inFixed(el) && !el.closest('nav') && (el.textContent ?? '').trim())
  const classed = candidates.filter((el) => /\b(btn|button|cta)\b/i.test(el.getAttribute('class') ?? ''))
  const btnEls = classed.length ? classed : candidates.filter((el) => { const cs = getComputedStyle(el); return cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent' && px(cs.paddingLeft) >= 8 })
  const button = btnEls.length ? mode(btnEls.map((el) => { const cs = getComputedStyle(el); return { paddingX: px(cs.paddingLeft), paddingY: px(cs.paddingTop), weight: Number(cs.fontWeight) || 400, transform: cs.textTransform, borderWidth: px(cs.borderTopWidth), radius: px(cs.borderTopLeftRadius) } })) : null

  // Cards: repeated siblings with a shadow, a border or a rounded box.
  const cards = []
  for (const el of root.querySelectorAll('*')) {
    if (cards.length > 200) break
    const cls = el.getAttribute('class')
    if (!cls || !el.parentElement) continue
    const twins = [...el.parentElement.children].filter((s) => s.getAttribute('class') === cls).length
    if (twins < 2) continue
    const cs = getComputedStyle(el)
    if (cs.boxShadow === 'none' && px(cs.borderTopWidth) === 0 && px(cs.borderTopLeftRadius) === 0) continue
    const blur = cs.boxShadow === 'none' ? 0 : px((cs.boxShadow.match(/(-?[\d.]+px)/g) ?? [])[2] ?? '0')
    cards.push({ radius: px(cs.borderTopLeftRadius), blur, borderWidth: px(cs.borderTopWidth), shadow: cs.boxShadow !== 'none' })
  }
  const card = cards.length ? mode(cards) : null

  const link = paras.map((p) => p.querySelector('a')).find(Boolean)
  const header = document.querySelector('header')
  const hcs = header ? getComputedStyle(header) : null
  // The header's visible links and buttons, a «Menu» button, and where the logo sits.
  const hLinks = header ? [...header.querySelectorAll('a, button')].filter((a) => visible(a) && (a.textContent ?? '').trim()) : []
  const logo = header?.querySelector('img, svg')?.getBoundingClientRect()
  // Where the page's content starts below the header (an article's picture or title).
  const headerBottom = header ? header.getBoundingClientRect().bottom : null
  // A page-title band: the h1 centred in a full-width box with a background of its own, right under the header.
  const h1 = root.querySelector('h1')
  let bandBox = h1?.parentElement
  while (bandBox && bandBox !== document.body && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(bandBox).backgroundColor)) bandBox = bandBox.parentElement
  const bandRect = h1 && bandBox && bandBox !== document.body && headerBottom !== null ? bandBox.getBoundingClientRect() : null
  const band = bandRect && Math.abs(bandRect.top - headerBottom) <= 2 && bandRect.width >= W * 0.95 && /center/.test(getComputedStyle(h1).textAlign) ? Math.round(h1.getBoundingClientRect().top - bandRect.top) : null
  const tops = headerBottom === null ? [] : [...root.querySelectorAll('p, h1, h2, img')].slice(0, 500).filter((el) => !el.closest('header, footer, nav') && visible(el)).map((el) => el.getBoundingClientRect()).filter((r) => r.width >= 20 && r.top >= headerBottom).map((r) => r.top - headerBottom)
  // Round share buttons with a mark, outside header and footer (and often outside main): their size and the space between them.
  const shares = [...document.querySelectorAll('a[href]')].filter((a) => /linkedin\.com|facebook\.com|twitter\.com|\/\/x\.com|^mailto:/i.test(a.getAttribute('href') ?? '') && !a.closest('header, footer, nav') && a.querySelector('svg, img') && visible(a)).map((a) => a.getBoundingClientRect()).filter((r) => r.width >= 24 && Math.abs(r.width - r.height) <= 2)
  const share = shares.length >= 2 && Math.abs(shares[1].top - shares[0].top) <= 2 ? { size: Math.round(shares[0].width), gap: Math.round(shares[1].left - shares[0].right) } : null
  // A title beside a picture (an article's aside layout): how far above the picture's middle the
  // middle of the title block (the h1 and what stands with it) sits.
  let titleLift = null
  if (h1) {
    const parts = [...h1.parentElement.children].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0)
    const top = Math.min(...parts.map((r) => r.top)), bottom = Math.max(...parts.map((r) => r.bottom))
    const hr = h1.getBoundingClientRect()
    const pic = [...root.querySelectorAll('img')].map((i) => i.getBoundingClientRect()).find((r) => r.height > bottom - top && (r.right <= hr.left || r.left >= hr.right) && r.top < top && r.bottom > bottom)
    if (pic) titleLift = Math.round((pic.top + pic.bottom) / 2 - (top + bottom) / 2)
  }
  // An article's share buttons (links to a network's share page, or buttons named after a network:
  // not links to the site's own profiles) and its title column beside or below the picture: the
  // title's indent in its column, and the spaces above the title (stacked) and the buttons.
  const NETWORK = [['linkedin', /linkedin/i], ['facebook', /facebook/i], ['x', /twitter|\/\/x\.com|^x$/i], ['email', /^mailto:|e-?mail/i]]
  const networkOf = (el) => NETWORK.find(([, re]) => re.test(el.getAttribute('href') ?? '') || re.test(el.getAttribute('aria-label') ?? ''))?.[0]
  const shareButtons = [...document.querySelectorAll('a[href], button')].filter((el) => !el.closest('header, footer, nav') && visible(el) && networkOf(el) &&
    (el.tagName === 'BUTTON' || /share|sharer|intent\/tweet|^mailto:/i.test(el.getAttribute('href') ?? '')))
  let articleBox = null
  if (h1 && shareButtons.length >= 2) {
    const hr = h1.getBoundingClientRect()
    const pic = [...root.querySelectorAll('img')].filter(visible).map((i) => i.getBoundingClientRect()).find((r) => r.width >= 200 && r.top < hr.top)
    let col = h1
    while (col.parentElement && col.parentElement !== document.body && !col.parentElement.querySelector('img')) col = col.parentElement
    const cr = col.getBoundingClientRect()
    const texts = [...col.querySelectorAll('*')].filter((e) => e.children.length === 0 && (e.textContent ?? '').trim() && visible(e)).map((e) => e.getBoundingClientRect())
    // The share block: the nearest container of the first button that also holds its label («Share»).
    let block = shareButtons[0]
    for (let i = 0; i < 5 && block.parentElement && !(block.textContent ?? '').trim(); i++) block = block.parentElement
    const br = block.getBoundingClientRect()
    const beside = pic && pic.right <= hr.left
    const stacked = pic && !beside && pic.bottom <= hr.top + 1
    const textTop = Math.min(...texts.map((r) => r.top)), textBottom = Math.max(...texts.map((r) => r.bottom))
    // The article's text below the share block: its first paragraph, heading or list outside the title
    // column (a fixed cookie notice is not the text). Null when the text starts beside the buttons.
    const fixed = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (/fixed|sticky/.test(getComputedStyle(x).position)) return true; return false }
    const first = [...root.querySelectorAll('p, h2, h3, h4, h5, h6, li, blockquote')].find((e) => !col.contains(e) && !block.contains(e) && !e.closest('header, footer, nav') && visible(e) && !fixed(e))
    const fr = first?.getBoundingClientRect()
    // From the buttons themselves: the block can reach below them.
    const buttonsBottom = Math.max(...shareButtons.map((b) => b.getBoundingClientRect().bottom))
    articleBox = {
      picRatio: pic ? Math.round((pic.height / pic.width) * 100) / 100 : null,
      titleInset: beside ? Math.round(hr.left - cr.left) : null,
      titleTop: stacked && texts.length ? Math.round(textTop - pic.bottom) : null,
      shareTop: beside && br.top > pic.bottom ? Math.round(br.top - pic.bottom) : stacked && texts.length && br.top > textBottom ? Math.round(br.top - textBottom) : null,
      textTop: (beside || stacked) && fr && fr.top >= buttonsBottom - 1 ? Math.round(fr.top - buttonsBottom) : null,
    }
  }
  // A tinted text box beside or above a picture: its inner space.
  const tinted = (el) => !/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(el).backgroundColor)
  const panelBox = [...root.querySelectorAll('h2, h3')].slice(0, 200).map((hd) => { let b = hd.parentElement; while (b && b !== document.body && !tinted(b)) b = b.parentElement; return b }).find((b) => {
    if (!b || b === document.body || b.closest('header, footer, nav') || !b.querySelector('p')) return false
    const r = b.getBoundingClientRect()
    return r.width > 200 && r.width < W * 0.95 && parseFloat(getComputedStyle(b).paddingLeft) > 0 && [...(b.parentElement?.children ?? [])].some((sib) => sib !== b && sib.querySelector('img'))
  })
  const panel = panelBox ? Math.round(parseFloat(getComputedStyle(panelBox).paddingLeft)) : null
  // The page's first photo-and-panel row (a hero «panel»): a tinted box with an h1 or h2 near the top,
  // beside or below a sibling with a picture. The gap between them, where the box's text sits (margins
  // inside the box count), the photo's shape, and whether both reach the window's edges.
  let heroPanel = null
  for (const hd of [...root.querySelectorAll('h1, h2')].slice(0, 20)) {
    if (!visible(hd) || hd.closest('header, footer, nav')) continue
    let b = hd.parentElement
    while (b && b !== document.body && !tinted(b)) b = b.parentElement
    if (!b || b === document.body) continue
    const br = b.getBoundingClientRect()
    if (headerBottom !== null && br.top - headerBottom > 600) break
    // The photo fills its sibling (a logo in a header bar does not).
    const photo = [...(b.parentElement?.children ?? [])].find((sib) => {
      const img = sib !== b && !sib.matches('header, nav') && sib.querySelector('img')
      if (!img) return false
      const ir = img.getBoundingClientRect(), sr = sib.getBoundingClientRect()
      return sr.width >= 150 && sr.height >= 100 && ir.width >= sr.width * 0.8 && ir.height >= sr.height * 0.8
    })
    const pr = photo?.getBoundingClientRect()
    const beside = pr && pr.right <= br.left + 1 && pr.bottom > br.top, above = pr && pr.bottom <= br.top + 1
    if (!beside && !above) continue
    const texts = [...b.querySelectorAll('*')].filter((e) => e.children.length === 0 && (e.textContent ?? '').trim() && visible(e)).map((e) => e.getBoundingClientRect())
    const hr = hd.getBoundingClientRect()
    const top = Math.min(...texts.map((r) => r.top)), bottom = Math.max(...texts.map((r) => r.bottom))
    // A box stretched to the photo's height says nothing about its space below the text; a photo
    // stretched to the box's height has no shape of its own.
    const level = beside && Math.abs(br.height - pr.height) <= 2
    const stretched = level && br.bottom - bottom > top - br.top + 8
    heroPanel = {
      gap: Math.round(beside ? br.left - pr.right : br.top - pr.bottom),
      inset: [top - br.top, br.right - hr.right, stretched ? null : br.bottom - bottom, hr.left - br.left].map((v) => (v === null ? null : Math.round(v))),
      ratio: level && !stretched ? null : Math.round((pr.width / pr.height) * 100) / 100,
      bleed: pr.left <= 1 && pr.width >= W - 2 && br.width >= W - 2,
    }
    break
  }
  // Whether the large headings break long words by themselves (CSS hyphens: auto).
  const hyphens = h1 ? getComputedStyle(h1).hyphens : null
  // Scroll-in animations: content below the first screen that is still invisible, or marked for one.
  const below = [...root.querySelectorAll('section, article, figure, div, h2, p')].slice(0, 3000).filter((el) => {
    const r = el.getBoundingClientRect()
    return r.top > innerHeight && r.width > 50 && r.height > 20 && Number(getComputedStyle(el).opacity) < 0.1
  })
  const marked = root.querySelectorAll('[data-aos], [data-sal], [data-scroll], .wow, [class*="fade-in"], [class*="reveal"]')
  // A CSS fade on a scroll timeline (Site Kit's motion fade) hides nothing until the page scrolls.
  const scrollFade = [...root.querySelectorAll('section')].some((el) => /view|scroll/.test(getComputedStyle(el).animationTimeline ?? ''))
  // Colours as painted: backgrounds by area, text by its length, links and buttons on their own.
  const clear = (c) => !c || /rgba\(0, 0, 0, 0\)|transparent/.test(c)
  const paint = { bg: {}, text: {}, action: {} }
  const add = (map, c, w) => { if (!clear(c) && w > 0) map[c] = (map[c] ?? 0) + w }
  for (const el of [...document.body.querySelectorAll('*')].slice(0, 5000)) {
    if (!visible(el)) continue
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    // Not the colour behind a picture that covers the box (an image's placeholder).
    const pic = el.querySelector('img, picture, video')?.getBoundingClientRect()
    if (!(pic && pic.width * pic.height >= r.width * r.height * 0.8)) add(paint.bg, cs.backgroundColor, Math.round((Math.min(r.width, W) * Math.min(r.height, 2000)) / 1000))
    add(paint.text, cs.color, [...el.childNodes].filter((n) => n.nodeType === 3).reduce((n, t) => n + (t.textContent ?? '').trim().length, 0))
    if (el.matches('a[href], button, [role=button]') && (el.textContent ?? '').trim()) { add(paint.action, cs.color, 1); add(paint.action, cs.backgroundColor, 2) }
  }
  const topOf = (map) => Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 12)
  const colors = { bg: topOf(paint.bg), text: topOf(paint.text), action: topOf(paint.action) }
  // The footer: its colour (or the page's under it), whether its logo has a row of its own over the
  // rest, a «©» line with links on it, and whether it shows contact details.
  const foot = document.querySelector('footer, [role=contentinfo]')
  let footer = null
  if (foot && visible(foot)) {
    let b = foot
    while (b && b !== document.documentElement && clear(getComputedStyle(b).backgroundColor)) b = b.parentElement
    const logoEl = foot.querySelector('img, svg')
    const lr = logoEl && visible(logoEl) ? logoEl.getBoundingClientRect() : null
    const blocks = [...foot.querySelectorAll('p, ul, ol, address, h2, h3, h4')].filter(visible).map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0)
    // The element whose own text has the «©» (its links may sit inside it).
    const copy = [...foot.querySelectorAll('*')].find((e) => [...e.childNodes].some((n) => n.nodeType === 3 && /©|copyright/i.test(n.textContent ?? '')))
    const cr = copy?.getBoundingClientRect()
    const onLine = cr ? [...foot.querySelectorAll('a[href]')].filter((a) => visible(a) && Math.abs(a.getBoundingClientRect().top - cr.top) <= 6).length : 0
    const ft = foot.innerText ?? ''
    // A phone number has eight digits or more; «2019-2026» is a span of years.
    const phone = (ft.match(/\+?\d[\d\s().-]{7,}\d/g) ?? []).some((x) => x.replace(/\D/g, '').length >= 8 && !/^(19|20)\d\d\s*[-–]\s*(19|20)\d\d$/.test(x.trim()))
    footer = {
      bg: b ? getComputedStyle(b).backgroundColor : 'rgb(255, 255, 255)',
      logoAbove: lr ? !blocks.some((r) => r.top < lr.bottom - 2 && r.bottom > lr.top + 2 && r.left >= lr.right) && blocks.some((r) => r.top >= lr.bottom - 2) : null,
      copyrightLine: cr ? onLine > 0 || /\|/.test(copy.parentElement?.textContent ?? '') : null,
      contact: /[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(ft) || phone,
    }
  }
  // An article's list of other articles after its text.
  const related = [...root.querySelectorAll('h2, h3, h4')].some((h) => /^(related|more (news|stories|articles)|read (also|more)|you (may|might) also|les også|relaterte|flere (saker|artikler|nyheter))/i.test((h.textContent ?? '').trim()))
  return {
    colors,
    footer,
    related,
    type,
    containers,
    textWidth,
    gutter,
    sections,
    trailing,
    button,
    card,
    linkUnderline: link ? getComputedStyle(link).textDecorationLine.includes('underline') : null,
    band,
    linkInText: link ? getComputedStyle(link).color === getComputedStyle(link.parentElement).color : null,
    share,
    titleLift,
    articleBox,
    panel,
    heroPanel,
    hyphens,
    header: header ? {
      height: Math.round(header.getBoundingClientRect().height),
      sticky: hcs.position === 'sticky' || hcs.position === 'fixed',
      links: hLinks.length,
      menuButton: hLinks.some((a) => /^(menu|meny|menü|menyen)$/i.test((a.textContent ?? '').trim())),
      logoCenter: logo ? Math.round(logo.left + logo.width / 2) : null,
      logoLeft: logo ? Math.round(logo.left) : null,
      logoHeight: logo ? Math.round(logo.height) : null,
      contentTop: tops.length ? Math.round(Math.min(...tops)) : null,
    } : null,
    reveal: below.length + marked.length,
    scrollFade,
    width: W,
  }
}

const round = (n, d = 4) => Number(n.toFixed(d))
/** px → rem, always with a leading digit (0.3125rem): kit:theme-check refuses «.3125rem». */
export const rem = (n) => `${round(n / 16)}rem`
const weight = (w) => Math.min(900, Math.max(100, Math.round(w / 100) * 100))
const mostCommon = (values) => {
  const counts = new Map()
  for (const v of values.filter((x) => x !== null && x !== undefined)) { const k = JSON.stringify(v); counts.set(k, { v, n: (counts.get(k)?.n ?? 0) + 1 }) }
  return [...counts.values()].sort((a, b) => b.n - a.n)[0]?.v ?? null
}

const RATIOS = [[1, 1], [5, 4], [4, 3], [3, 2], [8, 5], [16, 9], [2, 1], [4, 5], [3, 4], [2, 3]]
/** A photo's shape as theme.json writes it: a common ratio within 2 %, else width/1. */
export const ratioOf = (r) => {
  const near = RATIOS.find(([w, h]) => Math.abs(w / h - r) / r < 0.02)
  return near ? `${near[0]}/${near[1]}` : `${round(r, 2)}/1`
}
/** [top, right, bottom, left] in px as CSS padding (an unknown bottom is the top), shortest form first. */
export const paddingOf = ([t, r, b, l]) => {
  const v = [t, r, b ?? t, l].map(rem)
  if (v.every((x) => x === v[0])) return v[0]
  if (v[0] === v[2] && v[1] === v[3]) return `${v[0]} ${v[1]}`
  return v[1] === v[3] ? `${v[0]} ${v[1]} ${v[2]}` : v.join(' ')
}
/** The hero panel measured on wide screens and phones as theme.json heroPanel, or null. */
export function heroPanelToken(d, m) {
  const ok = (v, hi) => typeof v === 'number' && v >= 0 && v <= hi
  const t = {}
  if (ok(d?.gap, 96)) t.gap = rem(d.gap)
  if (ok(m?.gap, 96)) t.gapMobile = rem(m.gap)
  if (d?.inset && [0, 1, 3].every((i) => ok(d.inset[i], 160)) && (d.inset[2] === null || ok(d.inset[2], 160))) t.padding = paddingOf(d.inset)
  if (m?.inset && [0, 1, 3].every((i) => ok(m.inset[i], 96)) && (m.inset[2] === null || ok(m.inset[2], 96))) t.paddingMobile = paddingOf(m.inset)
  if (ok(d?.ratio, 4) && d.ratio >= 0.25) t.ratio = ratioOf(d.ratio)
  if (ok(m?.ratio, 4) && m.ratio >= 0.25) t.ratioMobile = ratioOf(m.ratio)
  if (m?.bleed) t.bleedMobile = true
  return Object.keys(t).length ? t : null
}

/**
 * The header as one of Site Kit's layouts (theme.json header.layout): a «Menu» button with few
 * other links is menu; a logo in the middle of the window is centered; anything else is bar.
 */
export function headerLayout(h, width) {
  if (!h) return null
  if (h.menuButton && (h.links ?? 0) <= 4) return 'menu'
  if (h.logoCenter && Math.abs(h.logoCenter - width / 2) <= width * 0.04) return 'centered'
  return 'bar'
}

/**
 * Sections fade in (theme.json motion) when at least half the pages hide content below the fold
 * or fade it in on a scroll timeline.
 */
export function motionFrom(measured) {
  const pages = measured.filter((m) => m.desktop)
  return pages.length && pages.filter((m) => (m.desktop.reveal ?? 0) >= 3 || m.desktop.scrollFade).length * 2 >= pages.length ? 'fade' : null
}

/** One heading or body style as a Site Kit typography token. */
export function typeToken(desktop, mobile) {
  if (!desktop) return null
  const t = { size: rem(desktop.size) }
  if (mobile && Math.abs(mobile.size - desktop.size) >= 1) t.sizeMobile = rem(mobile.size)
  if (desktop.lineHeight) t.lineHeight = String(round(desktop.lineHeight / desktop.size, 3))
  t.weight = weight(desktop.weight)
  // Normal spacing too: the kit's own heading styles are set tighter, and would stay without it.
  if (typeof desktop.letterSpacing === 'number') t.letterSpacing = desktop.letterSpacing ? `${round(desktop.letterSpacing / desktop.size, 3)}em` : '0em'
  if (['uppercase', 'lowercase', 'capitalize'].includes(desktop.transform)) t.transform = desktop.transform
  return t
}

/**
 * The old site's typefaces as Site Kit's font slots: the body text's family is text; heading
 * and figure families that differ fill display, then accent (a fourth is left to the text font).
 * keys says which type style uses which slot.
 */
export function fontRoles(families) {
  const text = families.body ?? null
  if (!text) return { roles: {}, keys: {} }
  const roles = { text }
  const keys = {}
  for (const key of ['display', 'h2', 'h3', 'h4', 'h5', 'figure', 'title']) {
    const f = families[key]
    if (!f || f === text) continue
    let role = Object.keys(roles).find((r) => roles[r] === f)
    if (!role) {
      role = !roles.display ? 'display' : !roles.accent ? 'accent' : null
      if (!role) continue
      roles[role] = f
    }
    keys[key] = role
  }
  return { roles, keys }
}

// Free families (self-hosted from @fontsource) by kind, for a font the customer has no web licence for.
const FREE = {
  condensed: { family: 'Barlow Condensed', package: '@fontsource/barlow-condensed' },
  mono: { family: 'IBM Plex Mono', package: '@fontsource/ibm-plex-mono' },
  serif: { family: 'Source Serif 4', package: '@fontsource-variable/source-serif-4' },
  gothic: { family: 'Work Sans', package: '@fontsource-variable/work-sans' },
  sans: { family: 'Inter', package: '@fontsource-variable/inter' },
}

/** A free look-alike for a font, by kind (from its name and the stack's generic family). */
export function lookAlike(name, generic = null) {
  const n = String(name ?? '')
  const g = String(generic ?? '')
  if (/condensed|compressed|narrow|\bcond\b/i.test(n)) return { ...FREE.condensed }
  if (/mono/i.test(n) || /monospace$/.test(g)) return { ...FREE.mono }
  if ((/serif/i.test(n) && !/sans/i.test(n)) || /^(ui-)?serif$/.test(g)) return { ...FREE.serif }
  if (/gothic|grotesk|grotesque/i.test(n)) return { ...FREE.gothic }
  return { ...FREE.sans }
}

/**
 * Container widths from [width, count] pairs: wide is the widest common one, content the most
 * common one at least 60 % of it (narrower ones are text columns). One width gives both.
 */
export function containerWidths(pairs) {
  const counts = new Map()
  for (const [w, n] of pairs) counts.set(w, (counts.get(w) ?? 0) + n)
  if (!counts.size) return {}
  const top = Math.max(...counts.values())
  const common = [...counts].filter(([, n]) => n >= Math.max(2, top * 0.2))
  const pool = common.length ? common : [...counts]
  const wide = Math.max(...pool.map(([w]) => w))
  const narrower = pool.filter(([w]) => w < wide && w >= wide * 0.6).sort((a, b) => b[1] - a[1])
  return { content: narrower[0]?.[0] ?? wide, wide }
}

/** The section spacing scale: up to four of the most common section paddings, smallest first. */
export function spacingScale(paddings) {
  const counts = new Map()
  for (const p of paddings) if (p >= 16) { const k = Math.round(p / 4) * 4; counts.set(k, (counts.get(k) ?? 0) + 1) }
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k).sort((a, b) => a - b)
  const keys = top.length === 1 ? ['m'] : top.length === 2 ? ['m', 'l'] : top.length === 3 ? ['s', 'm', 'l'] : ['s', 'm', 'l', 'xl']
  return Object.fromEntries(top.map((v, i) => [keys[i], rem(v)]))
}

/** Site Kit theme tokens from the measured pages ({ desktop, mobile } probe results per page). */
export function tokensFrom(measured) {
  const pick = (vp, f) => mostCommon(measured.map((m) => m[vp] && f(m[vp])))
  const typography = {}
  for (const key of ['body', 'display', 'h2', 'h3', 'h4', 'h5', 'figure', 'lead']) {
    const t = typeToken(pick('desktop', (p) => p.type[key]), pick('mobile', (p) => p.type[key]))
    if (t) typography[key] = t
  }
  // Article titles: a second h1 style in another font or case than the most common one (display),
  // on two pages or more. Those pages are the articles: where their content starts is article.top.
  const display = pick('desktop', (p) => p.type.display)
  const titlePages = measured.filter((m) => display && m.desktop?.type.display && (m.desktop.type.display.family !== display.family || m.desktop.type.display.transform !== display.transform))
  const titleStyle = mostCommon(titlePages.map((m) => m.desktop.type.display))
  const articles = titlePages.filter((m) => JSON.stringify(m.desktop.type.display) === JSON.stringify(titleStyle))
  const tokens = { typography }
  if (articles.length >= 2) {
    const t = typeToken(titleStyle, mostCommon(articles.map((m) => m.mobile?.type.display)))
    if (t) typography.title = t
    const top = mostCommon(articles.map((m) => m.desktop.header?.contentTop))
    const topMobile = mostCommon(articles.map((m) => m.mobile?.header?.contentTop))
    if (top !== null && top <= 160) (tokens.article ??= {}).top = rem(top)
    if (topMobile !== null && topMobile <= 120) (tokens.article ??= {}).topMobile = rem(topMobile)
  }
  const { content, wide } = containerWidths(measured.flatMap((m) => m.desktop?.containers ?? []))
  const textWidth = pick('desktop', (p) => p.textWidth)
  // A side margin shows only where the content reaches it: within 6rem of the edge on a wide
  // window, 3rem on a phone. Further in, the page is a narrow centred one and the kit keeps its own.
  const gutter = pick('desktop', (p) => p.gutter)
  const gutterMobile = pick('mobile', (p) => p.gutter)
  const side = gutter && gutter <= 96 ? gutter : null
  const pad = side ?? 32
  tokens.containers = {}
  if (content) tokens.containers.content = rem(content + 2 * pad)
  // Always with content: one width on the old site means the kit's wider default must not stay.
  if (wide) tokens.containers.wide = rem(wide + 2 * pad)
  if (textWidth && (!content || textWidth < content - 64)) tokens.containers.text = rem(textWidth)
  if (side) tokens.containers.gutter = rem(side)
  if (gutterMobile && gutterMobile <= 48) tokens.containers.gutterMobile = rem(gutterMobile)
  // Section spacing from full-width or <section> blocks only: inner elements' padding is not it.
  const spacing = spacingScale(measured.flatMap((m) => (m.desktop?.sections ?? []).filter((s) => s.fullWidth || s.tag === 'section').flatMap((s) => [s.paddingTop, s.paddingBottom])))
  if (Object.keys(spacing).length) tokens.spacing = spacing
  const b = pick('desktop', (p) => p.button)
  if (b) {
    tokens.button = { paddingX: rem(b.paddingX), paddingY: rem(b.paddingY), weight: weight(b.weight) }
    if (['uppercase', 'lowercase', 'capitalize'].includes(b.transform)) tokens.button.transform = b.transform
    if (b.borderWidth) tokens.button.borderWidth = `${round(b.borderWidth, 2)}px`
  }
  const c = pick('desktop', (p) => p.card)
  if (c) tokens.card = { radius: rem(c.radius), shadow: !c.shadow ? 'none' : c.blur <= 3 ? 'sm' : c.blur <= 8 ? 'md' : 'lg', ...(c.borderWidth ? { borderWidth: `${round(c.borderWidth, 2)}px` } : {}) }
  const underline = pick('desktop', (p) => p.linkUnderline)
  if (underline !== null) tokens.link = { underline }
  if (pick('desktop', (p) => p.linkInText) === true) tokens.link = { ...tokens.link, color: 'text' }
  const layout = mostCommon(measured.map((m) => m.desktop && headerLayout(m.desktop.header, m.desktop.width)))
  const header = layout && layout !== 'bar' ? { layout } : {}
  // The bar's height, the logo's inset from the edge (the bar's side padding) and the logo's height.
  // A centred header has its menu on a row of its own and its logo in the middle: neither applies.
  if (layout !== 'centered') {
    const h = (vp, k) => pick(vp, (p) => p.header?.[k] ?? null)
    const within = (v, lo, hi) => v !== null && v >= lo && v <= hi
    if (within(h('desktop', 'height'), 40, 160)) header.height = rem(h('desktop', 'height'))
    if (within(h('mobile', 'height'), 40, 160)) header.heightMobile = rem(h('mobile', 'height'))
    if (within(h('desktop', 'logoLeft'), 4, 96)) header.gutter = rem(h('desktop', 'logoLeft'))
    if (within(h('mobile', 'logoLeft'), 4, 48)) header.gutterMobile = rem(h('mobile', 'logoLeft'))
    if (within(h('desktop', 'logoHeight'), 12, 120)) header.logoHeight = rem(h('desktop', 'logoHeight'))
    if (within(h('mobile', 'logoHeight'), 12, 120)) header.logoHeightMobile = rem(h('mobile', 'logoHeight'))
  }
  if (Object.keys(header).length) tokens.header = header
  // The page-title band's padding, where two pages or more have one.
  const bandPad = (vp) => mostCommon(measured.map((m) => m[vp]?.band ?? null))
  if (measured.filter((m) => typeof m.desktop?.band === 'number').length >= 2) {
    tokens.titleBand = { padding: rem(bandPad('desktop')) }
    if (bandPad('mobile') !== null) tokens.titleBand.paddingMobile = rem(bandPad('mobile'))
  }
  // Share buttons and the title's lift beside the picture (article pages), and text panels.
  const article = {}
  const inRange = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi
  const share = pick('desktop', (p) => p.share), shareMobile = pick('mobile', (p) => p.share)
  if (inRange(share?.size, 24, 96)) article.shareSize = rem(share.size)
  if (inRange(shareMobile?.size, 24, 96)) article.shareSizeMobile = rem(shareMobile.size)
  if (inRange(share?.gap, 0, 48)) article.shareGap = rem(share.gap)
  const lift = pick('desktop', (p) => p.titleLift)
  if (inRange(lift, 4, 240)) article.titleLift = rem(lift)
  // Each on its own: pages differ by a pixel here and there.
  const box = (vp, key) => pick(vp, (p) => p.articleBox?.[key] ?? null)
  if (inRange(box('desktop', 'titleInset'), 4, 96)) article.titleInset = rem(box('desktop', 'titleInset'))
  if (inRange(box('mobile', 'titleTop'), 0, 96)) article.titleTopMobile = rem(box('mobile', 'titleTop'))
  if (inRange(box('desktop', 'shareTop'), 0, 240)) article.shareTop = rem(box('desktop', 'shareTop'))
  if (inRange(box('mobile', 'shareTop'), 0, 240)) article.shareTopMobile = rem(box('mobile', 'shareTop'))
  if (inRange(box('desktop', 'textTop'), 0, 240)) article.textTop = rem(box('desktop', 'textTop'))
  if (inRange(box('mobile', 'textTop'), 0, 240)) article.textTopMobile = rem(box('mobile', 'textTop'))
  if (Object.keys(article).length) tokens.article = { ...tokens.article, ...article }
  const panel = pick('desktop', (p) => p.panel), panelMobile = pick('mobile', (p) => p.panel)
  if (inRange(panel, 4, 96)) tokens.panel = { padding: rem(panel), ...(inRange(panelMobile, 4, 64) ? { paddingMobile: rem(panelMobile) } : {}) }
  const heroPanel = heroPanelToken(pick('desktop', (p) => p.heroPanel), pick('mobile', (p) => p.heroPanel))
  if (heroPanel) tokens.heroPanel = heroPanel
  // The page-title band, the footer and the article's layout, picture and list of other articles.
  if (tokens.titleBand) tokens.pageTitle = 'band'
  const foot = mostCommon(measured.map((m) => m.desktop?.footer ?? null))
  if (foot) {
    const bg = toHex(parseColor(foot.bg) ?? { r: 255, g: 255, b: 255 })
    tokens.footer = {
      tone: contrast(bg, '#ffffff') >= contrast(bg, '#000000') ? 'dark' : 'light',
      ...(typeof foot.logoAbove === 'boolean' ? { layout: foot.logoAbove ? 'above' : 'side' } : {}),
      ...(typeof foot.copyrightLine === 'boolean' ? { bottom: foot.copyrightLine ? 'line' : 'bar' } : {}),
      contact: foot.contact ? 'show' : 'hide',
    }
  }
  const arts = measured.filter((m) => m.desktop?.articleBox)
  if (arts.length) {
    const beside = arts.filter((m) => m.desktop.articleBox.titleInset !== null).length * 2 > arts.length
    article.layout = beside ? 'aside' : 'stacked'
    const ratio = mostCommon(arts.map((m) => m.desktop.articleBox.picRatio ?? null))
    if (beside && ratio) article.image = ratio >= 1.15 ? 'portrait' : 'natural'
    article.related = arts.some((m) => m.desktop.related) ? 'show' : 'hide'
    tokens.article = { ...tokens.article, ...article }
  }
  // Colours as painted on the measured pages, all together.
  const merge = (key) => [...measured.reduce((acc, m) => { for (const [c, w] of m.desktop?.colors?.[key] ?? []) acc.set(c, (acc.get(c) ?? 0) + w); return acc }, new Map())]
  const colors = paletteFrom({ bg: merge('bg'), text: merge('text'), action: merge('action') })
  // Sections that start with their text, without space above it: text blocks do the same.
  const firsts = measured.flatMap((m) => (m.desktop?.sections ?? []).map((s) => s.firstGap)).filter((g) => typeof g === 'number')
  if (firsts.length >= 3 && firsts.filter((g) => g <= 1).length >= firsts.length * 0.7) tokens.text = { trimFirst: true }
  // Headings that never break a word by themselves (the browser's default, manual).
  if (['manual', 'none'].includes(pick('desktop', (p) => p.hyphens))) tokens.text = { ...tokens.text, hyphens: 'manual' }
  if (motionFrom(measured)) tokens.motion = 'fade'
  const families = Object.fromEntries(['body', 'display', 'h2', 'h3', 'h4', 'h5', 'figure'].map((k) => [k, pick('desktop', (p) => p.type[k]?.family)]).filter(([, f]) => f))
  if (titleStyle?.family) families.title = titleStyle.family
  const { roles, keys } = fontRoles(families)
  for (const [key, role] of Object.entries(keys)) if (typography[key]) typography[key].family = role
  // The title sits on a heading class that may use another font: name the text font when it is that.
  if (typography.title && families.title && families.title === roles.text) typography.title.family = 'text'
  const genericOf = (name) => mostCommon(measured.flatMap((m) => Object.values(m.desktop?.type ?? {})).filter((t) => t?.family === name).map((t) => t.generic))
  const fonts = Object.fromEntries(Object.entries(roles).map(([role, name]) => [role, { name, lookAlike: lookAlike(name, genericOf(name)) }]))
  return { tokens, buttonRadius: b ? (b.radius >= 999 ? '9999px' : rem(b.radius)) : null, fonts, colors }
}

const toPx = (v) => (v ? parseFloat(v) * (String(v).endsWith('rem') ? 16 : 1) : 0)

/**
 * How the new site's design differs from the old one's, both as tokens from this probe: one line per
 * difference, naming what sets it. Fonts are compared by role (a free look-alike is fine), sizes
 * within 12 %.
 */
export function designDiff(old, fresh) {
  const out = []
  for (const key of ['display', 'h2', 'h3', 'h4', 'h5', 'body', 'figure']) {
    const a = old.typography?.[key]
    const b = fresh.typography?.[key]
    if (!a || !b) continue
    const [as, bs] = [toPx(a.size), toPx(b.size)]
    if (as && bs && Math.abs(as - bs) / as > 0.12) out.push(`${key}: ${Math.round(as)} px on the old site, ${Math.round(bs)} px on the new (typography.${key}.size)`)
    if ((a.transform ?? 'none') !== (b.transform ?? 'none')) out.push(`${key}: ${a.transform ?? 'none'} on the old site, ${b.transform ?? 'none'} on the new (typography.${key}.transform)`)
    if ((a.family ?? 'text') !== (b.family ?? 'text')) out.push(`${key}: the ${a.family ?? 'text'} font on the old site, the ${b.family ?? 'text'} font on the new (typography.${key}.family and site/fonts.ts)`)
  }
  const layout = [old.header?.layout ?? 'bar', fresh.header?.layout ?? 'bar']
  if (layout[0] !== layout[1]) out.push(`header: ${layout[0]} on the old site, ${layout[1]} on the new (header.layout)`)
  const motion = [old.motion ?? 'none', fresh.motion ?? 'none']
  if (motion[0] !== motion[1]) out.push(`motion: ${motion[0]} on the old site, ${motion[1]} on the new (motion)`)
  if ((old.button?.transform ?? 'none') !== (fresh.button?.transform ?? 'none')) out.push(`buttons: ${old.button?.transform ?? 'none'} on the old site, ${fresh.button?.transform ?? 'none'} on the new (button.transform)`)
  return out
}

/** Probes one page at desktop and mobile width: { desktop, mobile }, a width that failed left out with a note. */
export async function measurePage(opened, url, { deadline, notes, log = () => {} }) {
  const m = {}
  for (const [vp, viewport] of VIEWPORTS) {
    if (Date.now() >= deadline) break
    log(`style ${pathOf(url)} (${vp})`)
    try {
      m[vp] = await withGuardedPage(opened.browser, viewport, { guard: opened.guard, timeoutMs: Math.min(PAGE_TIMEOUT_MS, deadline - Date.now()) }, async (page) => {
        await page.goto(url, { waitUntil: 'load' })
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
        await page.evaluate(() => document.fonts?.ready)
        return page.evaluate(PROBE)
      })
    } catch (e) { notes.push(`${url} (${vp}): ${String(e.message).split('\n')[0]}`) }
  }
  return m
}

/** The home page and the first page of each template, at most 8. */
function stylePages(out, inventory) {
  const urls = [inventory.source]
  const exFile = path.join(out, 'extract.json')
  if (fs.existsSync(exFile)) for (const t of readJson(exFile).templates ?? []) urls.push(t.examples[0])
  const seen = new Set()
  return urls.filter((u) => u && !seen.has(pathOf(u)) && seen.add(pathOf(u))).slice(0, MAX_PAGES)
}

/**
 * @param {string} out a crawl folder (inventory.json; extract.json for one page per template)
 * @param {{ allowPrivate?: boolean, budgetMs?: number, log?: (s: string) => void, launchBrowser?: Function, lookup?: Function }} opts
 */
export async function style(out, { allowPrivate = false, budgetMs = 5 * 60_000, log = () => {}, launchBrowser = defaultLaunch, lookup } = {}) {
  const deadline = Date.now() + budgetMs
  const inventory = readJson(path.join(out, 'inventory.json'))
  const origin = new URL(inventory.source).origin
  const extract = fs.existsSync(path.join(out, 'extract.json')) ? readJson(path.join(out, 'extract.json')) : { pages: [] }
  const templateOf = new Map((extract.pages ?? []).map((p) => [pathOf(p.url), p.template]))
  const notes = []
  // The old site is the site being read here, so --allow-private applies to it.
  const opened = await openBrowser({ origin, allowPrivate, launchBrowser, lookup })
  if (opened.skipped) throw new Error(`${opened.skipped} style needs a browser.`)
  const measured = []
  try {
    for (const url of stylePages(out, inventory)) {
      if (Date.now() >= deadline) { notes.push(`Stopped at the time budget after ${measured.length} pages.`); break }
      const m = { url, template: templateOf.get(pathOf(url)) ?? null, ...(await measurePage(opened, url, { deadline, notes, log })) }
      if (m.desktop) measured.push(m)
    }
  } finally { await opened.close() }
  if (!measured.length) throw new Error(`No page could be measured: ${notes.join('; ')}`)

  const { tokens, buttonRadius, fonts, colors } = tokensFrom(measured)
  if (colors) notes.push(`Colours as the pages paint them (they replace theme's guesses from the CSS): ${Object.entries(colors).map(([k, v]) => `${k} ${v}`).join(', ')}.`)
  for (const [role, f] of Object.entries(fonts)) {
    notes.push(`Font (${role}): «${f.name}». With a web licence, put its woff2 in public/brand/fonts/; otherwise use the free look-alike «${f.lookAlike.family}» (${f.lookAlike.package}). It is ${role === 'text' ? 'siteFont' : `${role}Font`} in site/fonts.ts.`)
  }
  const header = mostCommon(measured.map((m) => m.desktop.header))
  if (header) notes.push(`Header: ${header.height}px high${header.sticky ? ', stays at the top when scrolling' : ''}; header.layout ${tokens.header?.layout ?? 'bar'}.${tokens.motion ? ' Sections fade in as they scroll into view: motion fade.' : ''}`)
  const templates = {}
  for (const m of measured) if (m.template && !templates[m.template]) templates[m.template] = { url: m.url, sections: m.desktop.sections, trailing: m.desktop.trailing ?? 0 }
  const result = { version: 1, source: inventory.source, measuredAt: new Date().toISOString(), tokens, colors, buttonRadius, fonts, templates, pages: measured, notes }
  fs.writeFileSync(path.join(out, 'style.json'), JSON.stringify(result, null, 2))

  // Merge into theme.draft.json (written by `theme`), or start one with the tokens alone.
  const draftFile = path.join(out, 'theme.draft.json')
  const draft = fs.existsSync(draftFile) ? readJson(draftFile) : { theme: {}, notes: ['theme.draft.json had no colours yet: run theme for colours, fonts and the logo.'] }
  draft.theme = { ...draft.theme, ...tokens, ...(colors ? { colors: { ...draft.theme.colors, ...colors } } : {}) }
  if (buttonRadius) draft.theme.radius = { ...(draft.theme.radius ?? { card: '1rem' }), button: buttonRadius }
  // Outside "theme": site/theme.json names slots, site/fonts.ts loads the files.
  if (Object.keys(fonts).length) draft.fonts = fonts
  draft.notes = [...(draft.notes ?? []).filter((n) => !n.startsWith('style:')), ...notes.map((n) => `style: ${n}`)]
  fs.writeFileSync(draftFile, JSON.stringify(draft, null, 2))
  // The design manual from the same measurements (design-guide.json), for Site Kit's admin.
  guide(out)
  return result
}
