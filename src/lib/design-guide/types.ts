import type { AdminLanguage } from '../admin-i18n'
import type { ColorKey, Theme } from '../theme'
import type { Family, TypeKey, TypeStyle } from '../theme-tokens'

/**
 * The old site's design as the move measured it (site-builder `guide`, design-guide.json; the
 * plan's designGuide). Kept as it was measured: the manual compares the live theme with it.
 */
export type DesignGuideRecord = {
  version: 1
  source?: string | null
  measuredAt?: string | null
  /** Colours as painted on the old pages: each use's share (null when only the theme roles are known). */
  palette?: { hex: string; background: number | null; text: number | null; action: number | null; role: ColorKey | null }[]
  /** The theme's colours; original when the move darkened one for contrast. */
  colors?: Partial<Record<ColorKey, { value: string; original?: string }>>
  fonts?: Partial<Record<Family, { name: string; generic?: string | null; lookAlike?: { family: string; package: string } | null; styles: string[] }>>
  type?: Partial<Record<TypeKey, TypeStyle>>
  scale?: { base: number; ratio: number; name: string | null } | null
  spacing?: { steps: NonNullable<Theme['spacing']>; unit: number | null }
  layout?: { containers?: NonNullable<Theme['containers']>; header?: { layout?: string; height?: number; sticky?: boolean } }
  components?: { button?: Theme['button']; card?: Theme['card']; link?: Theme['link']; radius?: Partial<Theme['radius']> }
  motion?: string
  rules?: DesignRule[]
  notes?: string[]
}

export type DesignRule = { kind: 'do' | 'dont'; nb: string; en: string }

export const NOTE_KEYS = ['colors', 'typography', 'spacing', 'layout', 'components', 'logo'] as const
export type NoteKey = (typeof NOTE_KEYS)[number]

/** The «design-guide» global as Payload stores it. */
export type DesignGuideData = {
  original?: DesignGuideRecord | null
  intro?: string | null
  notes?: Partial<Record<NoteKey, string | null>> | null
  rules?: { id?: string | null; kind: 'do' | 'dont'; text: string }[] | null
}

/**
 * What an import writes: the measured record always, the rules only while the manual has none
 * (in the admin's language), so what editors wrote stays.
 */
export function guideUpdate(current: DesignGuideData | null, record: DesignGuideRecord, lang: AdminLanguage): DesignGuideData {
  const seed = !current?.rules?.length && record.rules?.length
  return { original: record, ...(seed ? { rules: record.rules!.map((r) => ({ kind: r.kind, text: r[lang] || r.nb })) } : {}) }
}
