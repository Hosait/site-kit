/**
 * What the «Designmanual» view shows, worked out without React: each value as the site draws it
 * (the theme, else the kit's own default), and how the new site differs from what the move measured.
 */
import { CONTRAST_PAIRS, contrastRatio, type ColorKey, type Theme } from '../theme'
import { DEFAULT_BUTTON, DEFAULT_CONTAINERS, DEFAULT_SPACING, type TypeKey, type TypeStyle } from '../theme-tokens'
import type { DesignGuideRecord } from './types'

/** A px or rem length in px (rem at 16 px); null for anything else. */
export function px(v: unknown): number | null {
  if (typeof v === 'number') return v
  const m = /^(-?\d+(?:\.\d+)?)(px|rem)$/.exec(String(v ?? ''))
  return m ? Number(m[1]) * (m[2] === 'rem' ? 16 : 1) : null
}

/** «1.25rem · 20 px»: the token and what it comes to. */
export function lengthLabel(v: unknown): string {
  const n = px(v)
  if (n === null) return String(v ?? '')
  return String(v).endsWith('rem') ? `${v} · ${Math.round(n * 10) / 10} px` : String(v)
}

/** The kit's type styles without tokens (globals.css .t-*; clamp() as its largest and smallest size). */
export const KIT_TYPE: Record<TypeKey, TypeStyle> = {
  body: { size: '1rem', lineHeight: '1.5', weight: 400 },
  display: { size: '4rem', sizeMobile: '2.5rem', lineHeight: '1.05', letterSpacing: '-0.04em', weight: 700 },
  title: { size: '4rem', sizeMobile: '2.5rem', lineHeight: '1.05', letterSpacing: '-0.04em', weight: 700 },
  h2: { size: '3rem', sizeMobile: '2rem', lineHeight: '1.1675', letterSpacing: '-0.04em', weight: 700 },
  h3: { size: '2rem', sizeMobile: '1.5rem', lineHeight: '1.25', letterSpacing: '-0.045em', weight: 700 },
  h4: { size: '1.375rem', lineHeight: '1.2', letterSpacing: '-0.02em', weight: 700 },
  h5: { size: '1.125rem', lineHeight: '1.3', letterSpacing: '-0.01em', weight: 700 },
  lead: { size: '1.5rem', sizeMobile: '1.125rem', lineHeight: '1.333', letterSpacing: '-0.03em', weight: 500 },
  eyebrow: { size: '0.875rem', letterSpacing: '0.12em', transform: 'uppercase', weight: 500 },
  small: { size: '0.875rem', lineHeight: '1.5', weight: 400 },
  figure: { size: '3rem', lineHeight: '1', weight: 700 },
}

/** A type style as the site draws it: the theme's token over the kit's default. */
export function typeStyle(theme: Theme, key: TypeKey): TypeStyle {
  const kit = KIT_TYPE[key]
  const own = theme.typography?.[key] ?? {}
  // A theme size without its own phone size is used everywhere.
  return { ...kit, ...(own.size && !own.sizeMobile ? { sizeMobile: undefined } : {}), ...own }
}

/** Widths, margins, spacing and buttons as the site draws them. */
export function measures(theme: Theme) {
  return {
    containers: { ...DEFAULT_CONTAINERS, ...theme.containers },
    spacing: { ...DEFAULT_SPACING, ...theme.spacing },
    button: { ...DEFAULT_BUTTON, ...theme.button },
    card: { radius: theme.radius.card, shadow: 'none', borderWidth: '0px', ...theme.card },
    link: { underline: true, ...theme.link },
  }
}

/** What each colour does in the kit's components (Norwegian; English in admin-i18n/en.json). */
export const COLOR_USE: Record<ColorKey, string> = {
  ink: 'Brødtekst, overskrifter og mørke seksjoner.',
  brand: 'Knapper og flater i merkefargen.',
  brandText: 'Lenker og tekst i merkefargen.',
  brandDark: 'Mørke merkeflater og lenker på lys tone.',
  tint: 'Lyse seksjoner og lenker på mørk bakgrunn.',
  muted: 'Grå seksjoner og bokser.',
  highlight: 'Uthevinger og feilmeldinger i skjemaer.',
  background: 'Sidens bakgrunn.',
}

/** The text/background pairs the kit draws with this colour (theme.ts CONTRAST_PAIRS), each ratio to one decimal. */
export function contrastOf(theme: Theme, key: ColorKey): { fg: ColorKey | 'white'; bg: ColorKey | 'white'; ratio: number; ok: boolean }[] {
  const color = (k: ColorKey | 'white') => (k === 'white' ? '#ffffff' : theme.colors[k])
  return CONTRAST_PAIRS.filter(([fg, bg]) => fg === key || bg === key).map(([fg, bg]) => {
    const ratio = contrastRatio(color(fg), color(bg))
    return { fg, bg, ratio: Math.round(ratio * 10) / 10, ok: ratio >= 4.5 }
  })
}

export type Difference = { group: 'color' | 'type' | 'containers' | 'spacing' | 'button' | 'card' | 'link' | 'header' | 'motion'; key: string; was: string; now: string }

const same = (a: unknown, b: unknown) => {
  const [x, y] = [px(a), px(b)]
  return x !== null && y !== null ? Math.abs(x - y) < 0.5 : String(a ?? '') === String(b ?? '')
}

/** Where the new site's design differs from what the move measured on the old one. */
export function differences(original: DesignGuideRecord | null | undefined, theme: Theme): Difference[] {
  if (!original) return []
  const out: Difference[] = []
  const add = (group: Difference['group'], key: string, was: unknown, now: unknown) => {
    if (was === undefined || was === null || was === '' || same(was, now)) return
    out.push({ group, key, was: String(was), now: now === undefined || now === null ? '' : String(now) })
  }
  for (const [k, c] of Object.entries(original.colors ?? {}) as [ColorKey, { value: string; original?: string }][]) add('color', k, c.original ?? c.value, theme.colors[k])
  for (const [k, s] of Object.entries(original.type ?? {}) as [TypeKey, TypeStyle][]) {
    const now = typeStyle(theme, k)
    for (const f of ['size', 'sizeMobile', 'weight', 'transform', 'family'] as const) add('type', `${k}.${f}`, s[f], now[f] ?? (f === 'family' ? 'text' : f === 'transform' ? 'none' : undefined))
  }
  const m = measures(theme)
  for (const [k, v] of Object.entries(original.layout?.containers ?? {})) add('containers', k, v, m.containers[k as keyof typeof m.containers])
  for (const [k, v] of Object.entries(original.spacing?.steps ?? {})) add('spacing', k, v, m.spacing[k as keyof typeof m.spacing])
  for (const [k, v] of Object.entries(original.components?.button ?? {})) add('button', k, v, m.button[k as keyof typeof m.button])
  for (const [k, v] of Object.entries(original.components?.card ?? {})) add('card', k, v, m.card[k as keyof typeof m.card])
  if (original.components?.link?.underline !== undefined) add('link', 'underline', original.components.link.underline, m.link.underline)
  add('header', 'layout', original.layout?.header?.layout, theme.header?.layout ?? 'bar')
  add('motion', 'motion', original.motion, theme.motion ?? 'none')
  return out
}

/** The classic type scales in Norwegian (site-builder names them in English). */
export const SCALE_NAMES: Record<string, string> = {
  'minor second': 'liten sekund',
  'major second': 'stor sekund',
  'minor third': 'liten ters',
  'major third': 'stor ters',
  'perfect fourth': 'ren kvart',
  'augmented fourth': 'forstørret kvart',
  'perfect fifth': 'ren kvint',
  'golden ratio': 'det gylne snitt',
}
