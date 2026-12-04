/**
 * The visual editor's «Stil» panel: a few site-wide choices (fonts per role, colours, button
 * corners, header) that write the «Utseende for nettstedet» draft (src/lib/appearance.ts). Every
 * other token stays in the admin global. No Payload imports, so the browser can use it.
 */
import type { AppearanceData } from '../appearance'
import type { Theme } from '../theme'
import { FAMILIES, type Family, type TypeKey } from '../theme-tokens'
import type { UploadedFonts } from '../site-fonts'

/** The text styles each font choice covers. Body text always uses the text font. */
export const FONT_ROLES = {
  headings: { label: 'Overskrifter', keys: ['display', 'h2', 'h3', 'h4', 'h5'] },
  labels: { label: 'Liten tekst over overskrifter', keys: ['eyebrow'] },
  figures: { label: 'Nøkkeltall', keys: ['figure'] },
} satisfies Record<string, { label: string; keys: TypeKey[] }>
export type FontRole = keyof typeof FONT_ROLES

export const SLOT_SHORT: Record<Family, string> = { text: 'Brødtekst', display: 'Visning', accent: 'Aksent' }

/** Button corners. «Standard» (no value) is the site's own, from site/theme.json. */
export const BUTTON_SHAPES = [
  { value: '0px', label: 'Firkantet' },
  { value: '8px', label: 'Avrundet' },
  { value: '999px', label: 'Rund' },
] as const

/** The font slot a role uses in a theme: its first text style decides. */
export const familyOf = (theme: Theme, role: FontRole): Family => theme.typography?.[FONT_ROLES[role].keys[0] as TypeKey]?.family ?? 'text'

/** The draft with every text style of a role in one font slot. */
export function withFamily<A extends AppearanceData>(a: A, role: FontRole, family: Family): A {
  const typography = { ...a.typography }
  for (const key of FONT_ROLES[role].keys as TypeKey[]) typography[key] = { ...typography[key], family }
  return { ...a, typography }
}

/** Font slots that have a typeface: from site/fonts.ts, or uploaded under «Skriftfiler». */
export const slotsWithFont = (inCode: Family[], uploaded: UploadedFonts): Family[] =>
  FAMILIES.filter((f) => inCode.includes(f) || (uploaded?.[f]?.length ?? 0) > 0)

const BOOKKEEPING = ['id', 'globalType', 'createdAt', 'updatedAt', '_status']

/** The draft's own fields, to send back to Payload. */
export const appearanceBody = (a: Record<string, unknown>): AppearanceData =>
  Object.fromEntries(Object.entries(a).filter(([k]) => !BOOKKEEPING.includes(k))) as AppearanceData
