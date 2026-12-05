// The old site's design as a design manual: the colours as painted, the fonts and the type styles
// that use them, the type scale, the spacing grid, layout and components, and rules in plain words
// (Norwegian and English), from what `theme` and `style` measured. Site Kit imports it into the
// admin's «Designmanual» (the plan's designGuide), where it is reviewed and edited.
import fs from 'node:fs'
import path from 'node:path'

import { parseColor, toHex } from './theme.js'

/** Mirrors ColorKey in site-kit src/lib/theme.ts, in the order a colour is matched to a role. */
const ROLES = ['background', 'ink', 'brand', 'tint', 'muted', 'highlight', 'brandText', 'brandDark']
const ROLE_NAMES = {
  ink: ['Tekstfargen', 'The text colour'],
  brand: ['Merkefargen', 'The brand colour'],
  brandText: ['Merkefargen for tekst', 'The brand colour for text'],
  brandDark: ['Den mørke merkefargen', 'The dark brand colour'],
  tint: ['Den lyse merkefargen', 'The light brand colour'],
  muted: ['Den dempede bakgrunnen', 'The muted background'],
  highlight: ['Uthevingsfargen', 'The highlight colour'],
  background: ['Bakgrunnen', 'The background'],
}
const STYLE_NAMES = {
  body: ['brødtekst', 'body text'],
  display: ['store titler', 'large titles'],
  h2: ['overskrift 2', 'heading 2'],
  h3: ['overskrift 3', 'heading 3'],
  h4: ['overskrift 4', 'heading 4'],
  h5: ['overskrift 5', 'heading 5'],
  lead: ['ingress', 'lead paragraphs'],
  eyebrow: ['tekst over overskrifter', 'eyebrows'],
  small: ['liten tekst', 'small text'],
  figure: ['nøkkeltall', 'key figures'],
  title: ['artikkeltitler', 'article titles'],
}
/** Classic type scales: [ratio, name]. The kit's admin names them in Norwegian. */
const SCALES = [[1.067, 'minor second'], [1.125, 'major second'], [1.2, 'minor third'], [1.25, 'major third'], [1.333, 'perfect fourth'], [1.414, 'augmented fourth'], [1.5, 'perfect fifth'], [1.618, 'golden ratio']]
const SCALE_NB = { 'minor second': 'liten sekund', 'major second': 'stor sekund', 'minor third': 'liten ters', 'major third': 'stor ters', 'perfect fourth': 'ren kvart', 'augmented fourth': 'forstørret kvart', 'perfect fifth': 'ren kvint', 'golden ratio': 'det gylne snitt' }
const DARKENED = /^(\w+) darkened from (#[0-9a-f]{6}) to (#[0-9a-f]{6})/i

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d
const toPx = (v) => (v === undefined || v === null || v === '' ? null : parseFloat(v) * (String(v).endsWith('rem') ? 16 : 1))
const list = (items, and) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`)
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const mostCommon = (values) => {
  const counts = new Map()
  for (const v of values) if (v !== null && v !== undefined) { const k = JSON.stringify(v); counts.set(k, { v, n: (counts.get(k)?.n ?? 0) + 1 }) }
  return [...counts.values()].sort((a, b) => b.n - a.n)[0]?.v ?? null
}

/** The step between the heading sizes (body up to the largest heading) and the classic scale within 0.03 of it. */
export function scaleOf(typography = {}) {
  const sizes = [...new Set(['body', 'h4', 'h3', 'h2', 'display'].map((k) => toPx(typography[k]?.size)).filter((v) => v))].sort((a, b) => a - b)
  const base = toPx(typography.body?.size)
  const steps = sizes.filter((v) => !base || v >= base)
  if (steps.length < 3) return null
  const ratio = round((steps.at(-1) / steps[0]) ** (1 / (steps.length - 1)))
  const near = SCALES.map(([r, name]) => ({ name, d: Math.abs(r - ratio) })).filter((s) => s.d <= 0.03).sort((a, b) => a.d - b.d)[0]
  return { base: base ?? steps[0], ratio, name: near?.name ?? null }
}

/** The grid lengths keep to: 8 when all are multiples of 8 px, else 4, else none. */
export function spacingUnit(values) {
  const px = values.map(toPx).filter((v) => v !== null)
  if (!px.length) return null
  const on = (unit) => px.every((v) => Math.abs(v - Math.round(v / unit) * unit) <= 0.5)
  return on(8) ? 8 : on(4) ? 4 : null
}

function paletteOf(pages, colors, originals) {
  const roleOf = (hex) => ROLES.find((r) => colors[r] === hex) ?? ROLES.find((r) => originals[r] === hex) ?? null
  const uses = { background: 'bg', text: 'text', action: 'action' }
  const sums = {}
  for (const [use, key] of Object.entries(uses)) {
    const m = new Map()
    for (const p of pages) {
      for (const [c, w] of p.desktop?.colors?.[key] ?? []) {
        const alpha = /rgba?\([^)]*[,/]\s*([\d.]+)\)/.exec(c)
        const parsed = parseColor(c)
        if (parsed && !(alpha && +alpha[1] < 0.9)) m.set(toHex(parsed), (m.get(toHex(parsed)) ?? 0) + w)
      }
    }
    sums[use] = m
  }
  const hexes = new Set(Object.values(sums).flatMap((m) => [...m.keys()]))
  if (!hexes.size) return ROLES.filter((r) => colors[r]).map((r) => ({ hex: colors[r], background: null, text: null, action: null, role: r }))
  const share = (use, hex) => {
    const total = [...sums[use].values()].reduce((a, b) => a + b, 0)
    return total ? round((sums[use].get(hex) ?? 0) / total) : 0
  }
  return [...hexes]
    .map((hex) => ({ hex, background: share('background', hex), text: share('text', hex), action: share('action', hex), role: roleOf(hex) }))
    .sort((a, b) => Math.max(b.background, b.text, b.action) - Math.max(a.background, a.text, a.action))
    .slice(0, 12)
}

function rulesOf(g) {
  const rules = []
  const add = (kind, nb, en) => rules.push({ kind, nb, en })
  add('do', 'Tekst skal ha minst 4,5:1 kontrast mot bakgrunnen (WCAG 2.1 AA).', 'Text needs at least 4.5:1 contrast against its background (WCAG 2.1 AA).')
  for (const [role, c] of Object.entries(g.colors)) {
    if (c.original) add('do', `${ROLE_NAMES[role][0]} er gjort mørkere fra ${c.original} til ${c.value} for å nå 4,5:1: bruk den nye verdien.`, `${ROLE_NAMES[role][1]} was darkened from ${c.original} to ${c.value} to reach 4.5:1: use the new value.`)
  }
  const brand = g.palette.find((p) => p.role === 'brand')
  if (brand?.action >= 0.3) add('do', `Merkefargen ${brand.hex} brukes til knapper og lenker.`, `The brand colour ${brand.hex} is for buttons and links.`)
  for (const f of Object.values(g.fonts)) {
    if (f.styles.length) add('do', `«${f.name}» brukes til ${list(f.styles.map((s) => STYLE_NAMES[s]?.[0] ?? s), 'og')}.`, `“${f.name}” is used for ${list(f.styles.map((s) => STYLE_NAMES[s]?.[1] ?? s), 'and')}.`)
  }
  const upper = Object.entries(g.type).filter(([, t]) => t?.transform === 'uppercase').map(([k]) => k)
  if (upper.length) add('do', `${capital(list(upper.map((k) => STYLE_NAMES[k]?.[0] ?? k), 'og'))} skrives med STORE BOKSTAVER.`, `${capital(list(upper.map((k) => STYLE_NAMES[k]?.[1] ?? k), 'and'))} are set in CAPITALS.`)
  const textPx = toPx(g.layout.containers.text)
  const bodyPx = toPx(g.type.body?.size) ?? 16
  if (textPx) {
    const chars = Math.round(textPx / (bodyPx * 0.5) / 5) * 5
    add('do', `Hold brødtekst innenfor ${Math.round(textPx)} px bredde (om lag ${chars} tegn per linje).`, `Keep body text within ${Math.round(textPx)} px (about ${chars} characters a line).`)
  }
  if (g.scale) {
    const pct = Math.round((g.scale.ratio - 1) * 100)
    add('do', `Overskriftene følger en skala på ${String(g.scale.ratio).replace('.', ',')}${g.scale.name ? ` (${SCALE_NB[g.scale.name]})` : ''}: hvert nivå er om lag ${pct} % større enn det under.`, `Headings follow a scale of ${g.scale.ratio}${g.scale.name ? ` (${g.scale.name})` : ''}: each level is about ${pct} % larger than the one below.`)
  }
  const steps = ['s', 'm', 'l', 'xl'].map((k) => g.spacing.steps[k]).filter(Boolean)
  if (steps.length) add('do', `Avstand mellom seksjoner følger skalaen ${steps.join(' / ')}${g.spacing.unit ? ` (et ${g.spacing.unit} px-rutenett)` : ''}.`, `Space between sections follows the scale ${steps.join(' / ')}${g.spacing.unit ? ` (${g.spacing.unit === 8 ? "an" : "a"} ${g.spacing.unit} px grid)` : ''}.`)
  const { button, card, link, radius } = g.components
  if (button.transform === 'uppercase') add('do', 'Knappetekst skrives med STORE BOKSTAVER.', 'Button labels are set in CAPITALS.')
  const r = toPx(radius.button)
  if (r === 0) add('do', 'Knapper har rette hjørner.', 'Buttons have square corners.')
  else if (r >= 999) add('do', 'Knapper har helt runde ender.', 'Buttons have fully rounded ends.')
  else if (r) add('do', `Knapper har ${radius.button} runde hjørner.`, `Buttons have ${radius.button} rounded corners.`)
  if (card.shadow === 'none') add('dont', 'Ikke bruk skygge på kort og bokser.', 'Do not put shadows on cards and boxes.')
  else if (card.shadow) add('do', `Kort har en ${card.shadow === 'sm' ? 'svak' : 'tydelig'} skygge.`, `Cards have a ${card.shadow === 'sm' ? 'faint' : 'clear'} shadow.`)
  if (card.borderWidth) add('do', `Kort har en tynn kantlinje (${card.borderWidth}).`, `Cards have a thin border (${card.borderWidth}).`)
  if (link.underline === true) add('do', 'Lenker i løpende tekst er understreket.', 'Links in running text are underlined.')
  if (link.underline === false) add('do', 'Lenker i løpende tekst er ikke understreket; de skilles ut med farge.', 'Links in running text are not underlined; colour sets them apart.')
  if (g.motion === 'fade') add('do', 'Seksjoner toner rolig inn når de kommer til syne, aldri for besøkende som har bedt om mindre bevegelse.', 'Sections fade in gently as they come into view, never for visitors who asked for less motion.')
  return rules
}

/**
 * The design manual's record from style.json (null when `style` has not run) and theme.draft.json.
 * @param {any} style @param {any} draft
 */
export function guideFrom(style, draft) {
  const theme = draft?.theme ?? {}
  const originals = {}
  for (const n of draft?.notes ?? []) { const m = DARKENED.exec(n); if (m) originals[m[1]] = m[2].toLowerCase() }
  const colors = Object.fromEntries(Object.entries(theme.colors ?? {}).map(([k, v]) => [k, originals[k] && originals[k] !== v ? { value: v, original: originals[k] } : { value: v }]))
  const pages = style?.pages ?? []
  const type = theme.typography ?? {}
  const genericOf = (name) => mostCommon(pages.flatMap((p) => Object.values(p.desktop?.type ?? {})).filter((t) => t?.family === name).map((t) => t.generic))
  const fonts = Object.fromEntries(Object.entries(style?.fonts ?? draft?.fonts ?? {}).map(([role, f]) => [
    role,
    { name: f.name, generic: genericOf(f.name), lookAlike: f.lookAlike ?? null, styles: Object.entries(type).filter(([, t]) => (t?.family ?? 'text') === role).map(([k]) => k) },
  ]))
  const header = mostCommon(pages.map((p) => p.desktop?.header))
  const g = {
    version: 1,
    source: style?.source ?? null,
    measuredAt: style?.measuredAt ?? null,
    palette: paletteOf(pages, theme.colors ?? {}, originals),
    colors,
    fonts,
    type,
    scale: scaleOf(type),
    spacing: { steps: theme.spacing ?? {}, unit: spacingUnit(Object.values(theme.spacing ?? {})) },
    layout: {
      containers: theme.containers ?? {},
      header: { layout: theme.header?.layout ?? 'bar', ...(header?.height ? { height: header.height } : {}), ...(header ? { sticky: Boolean(header.sticky) } : {}) },
    },
    components: { button: theme.button ?? {}, card: theme.card ?? {}, link: theme.link ?? {}, radius: theme.radius ?? {} },
    motion: theme.motion ?? 'none',
    rules: [],
    // Notes for the people reviewing the move; those on fonts and site/fonts.ts are for the builder.
    notes: (draft?.notes ?? []).filter((n) => !DARKENED.test(n) && !n.startsWith('style:')),
  }
  g.rules = rulesOf(g)
  return g
}

/** Writes design-guide.json in a crawl folder from its style.json and theme.draft.json; needs no network. */
export function guide(dir) {
  const read = (f) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null)
  const draft = read('theme.draft.json')
  if (!draft) throw new Error(`The design guide needs theme.draft.json in ${dir}: run theme (and style) first.`)
  const g = guideFrom(read('style.json'), draft)
  fs.writeFileSync(path.join(dir, 'design-guide.json'), JSON.stringify(g, null, 2))
  return g
}
