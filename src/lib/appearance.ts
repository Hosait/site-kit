/**
 * «Utseende for nettstedet» (src/collections/Appearance.ts): design tokens editors change in the admin.
 * site/theme.json stays the default. A filled field in the global wins; an empty one keeps
 * theme.json's value. The merged theme goes through the same checks as theme.json before use.
 */
import { contrastFailures, HEX, validateTheme, type ColorKey, type Theme } from './theme'
import type { Family, HeaderLayout, TypeKey, TypeStyle } from './theme-tokens'
import { LOOKS, type LookBlock, type LookDefaults } from './looks'
import type { UploadedFonts } from './site-fonts'

type Maybe<T> = T | null | undefined

/** The global's data, as Payload stores it: unset fields are null or empty. */
export type AppearanceData = {
  colors?: Maybe<Partial<Record<ColorKey, Maybe<string>>>>
  radius?: Maybe<{ button?: Maybe<string>; card?: Maybe<string> }>
  typography?: Maybe<Partial<Record<TypeKey, Maybe<{ [K in keyof TypeStyle]?: Maybe<TypeStyle[K]> }>>>>
  header?: Maybe<{ layout?: Maybe<string> }>
  motion?: Maybe<string>
  blocks?: Maybe<Partial<Record<LookBlock, Maybe<string>>>>
  /** Uploaded font files per slot (src/lib/site-fonts.ts); not part of the theme tokens. */
  fonts?: UploadedFonts
}

/** Editor names of the colours (Norwegian, like the rest of the admin). */
export const COLOR_LABELS: Record<ColorKey | 'white', string> = {
  ink: 'Tekst',
  brand: 'Merkefarge',
  brandText: 'Merkefarge for tekst',
  brandDark: 'Mørk merkefarge',
  tint: 'Lys tone',
  muted: 'Dempet bakgrunn',
  highlight: 'Fremheving',
  background: 'Bakgrunn',
  white: 'Hvit',
}

export const FAMILY_LABELS: Record<Family, string> = { text: 'Brødtekstskriften', display: 'Visningsskriften', accent: 'Aksentskriften' }

export const HEADER_LABELS: Record<HeaderLayout, string> = {
  bar: 'Logo og meny på én linje',
  menu: 'Logo og «Meny»-knapp',
  centered: 'Logo i midten, meny under',
}

const filled = (v: unknown) => v !== null && v !== undefined && v !== ''

/** The filled fields of a group, or nothing. */
function setFields<T extends object>(group: Maybe<object>): Partial<T> {
  return Object.fromEntries(Object.entries(group ?? {}).filter(([, v]) => filled(v))) as Partial<T>
}

/** theme.json with the global on top. theme.json itself is not changed. */
export function mergeAppearance(base: Theme, a: Maybe<AppearanceData>): Theme {
  if (!a) return base
  const out: Theme = { ...base, colors: { ...base.colors, ...setFields(a.colors) }, radius: { ...base.radius, ...setFields(a.radius) } }
  const typography = { ...base.typography }
  for (const [key, style] of Object.entries(a.typography ?? {}) as [TypeKey, Maybe<object>][]) {
    const set = setFields<TypeStyle>(style)
    if (Object.keys(set).length) typography[key] = { ...typography[key], ...set }
  }
  if (Object.keys(typography).length) out.typography = typography
  if (filled(a.header?.layout)) out.header = { ...base.header, layout: a.header!.layout as never }
  if (filled(a.motion)) out.motion = a.motion as never
  const blocks = { ...base.blocks, ...setFields<LookDefaults>(a.blocks) }
  if (Object.keys(blocks).length) out.blocks = blocks
  return out
}

/** Why a merged theme may not be published: values the theme check refuses, and text that is hard to read. */
export function appearanceProblems(theme: Theme): string[] {
  const problems: string[] = []
  try {
    validateTheme(theme)
  } catch (e) {
    problems.push(...(e as Error).message.replace(/^site\/theme\.json: /, '').split('; ').map((p) => `Ugyldig verdi: ${p}`))
  }
  // Contrast only between valid colours.
  if (Object.values(theme.colors ?? {}).every((c) => HEX.test(c))) {
    for (const { fg, bg, ratio } of contrastFailures(theme)) {
      problems.push(`«${COLOR_LABELS[fg]}» på «${COLOR_LABELS[bg]}»: ${ratio.toFixed(2).replace('.', ',')}:1, må være minst 4,5:1`)
    }
  }
  return problems
}

/** A block whose look is «auto» (or unset) gets the site's look; other blocks are returned as they are. */
export function withLookDefault<B extends { blockType?: string; look?: unknown }>(block: B, looks: Maybe<LookDefaults>): B {
  const type = block.blockType as LookBlock
  const look = looks?.[type]
  if (!look || !(type in LOOKS) || (filled(block.look) && block.look !== 'auto')) return block
  return { ...block, look }
}
