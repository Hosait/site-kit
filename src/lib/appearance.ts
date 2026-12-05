/**
 * «Utseende for nettstedet» (src/collections/Appearance.ts): design tokens editors change in the admin.
 * site/theme.json stays the default. A filled field in the global wins; an empty one keeps
 * theme.json's value. The merged theme goes through the same checks as theme.json before use.
 */
import { contrastFailures, HEX, validateTheme, type ColorKey, type Theme } from './theme'
import type { ArticleImage, ArticleLayout, ArticleRelated, Family, FooterBottom, FooterContact, FooterLayout, FooterTone, HeaderLayout, Motion, PageTitle, SHADOWS, Transform, TypeKey, TypeStyle } from './theme-tokens'
import { LOOKS, type LookBlock, type LookDefaults } from './looks'
import type { UploadedFonts } from './site-fonts'
import { norwegian, type Translate } from './admin-i18n'

type Maybe<T> = T | null | undefined

/** The global's data, as Payload stores it: unset fields are null or empty. */
export type AppearanceData = {
  colors?: Maybe<Partial<Record<ColorKey, Maybe<string>>>>
  radius?: Maybe<{ button?: Maybe<string>; card?: Maybe<string> }>
  typography?: Maybe<Partial<Record<TypeKey, Maybe<{ [K in keyof TypeStyle]?: Maybe<TypeStyle[K]> }>>>>
  header?: Maybe<{ layout?: Maybe<string> }>
  footer?: Maybe<{ tone?: Maybe<string> }>
  pageTitle?: Maybe<string>
  article?: Maybe<{ layout?: Maybe<string>; related?: Maybe<string>; image?: Maybe<string> }>
  motion?: Maybe<string>
  blocks?: Maybe<Partial<Record<LookBlock, Maybe<string>>>>
  containers?: Maybe<{ text?: Maybe<string>; content?: Maybe<string>; wide?: Maybe<string>; gutter?: Maybe<string>; gutterMobile?: Maybe<string> }>
  spacing?: Maybe<{ s?: Maybe<string>; m?: Maybe<string>; l?: Maybe<string>; xl?: Maybe<string> }>
  button?: Maybe<{ paddingX?: Maybe<string>; paddingY?: Maybe<string>; borderWidth?: Maybe<string>; weight?: Maybe<number>; transform?: Maybe<string> }>
  card?: Maybe<{ radius?: Maybe<string>; borderWidth?: Maybe<string>; shadow?: Maybe<string> }>
  /** underline yes|no; color brand (the kit's, also over theme.json's text) or text. */
  link?: Maybe<{ underline?: Maybe<string>; color?: Maybe<string> }>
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

export const TYPE_LABELS: Record<TypeKey, string> = {
  body: 'Brødtekst',
  display: 'Store titler',
  h2: 'Overskrift 2',
  h3: 'Overskrift 3',
  h4: 'Overskrift 4',
  h5: 'Overskrift 5',
  lead: 'Ingress',
  eyebrow: 'Liten tekst over overskrift',
  small: 'Liten tekst',
  figure: 'Nøkkeltall',
  title: 'Artikkeltittel',
}

export const TRANSFORM_LABELS: Record<Transform, string> = {
  none: 'Som skrevet',
  uppercase: 'STORE BOKSTAVER',
  lowercase: 'små bokstaver',
  capitalize: 'Stor Forbokstav',
}
export const SHADOW_LABELS: Record<keyof typeof SHADOWS, string> = { none: 'Ingen skygge', sm: 'Svak skygge', md: 'Middels skygge', lg: 'Tydelig skygge' }
export const UNDERLINE_LABELS = { yes: 'Understreket', no: 'Ikke understreket' } as const
export const LINK_COLOR_LABELS = { brand: 'Merkefargen', text: 'Tekstens farge' } as const

export const MOTION_LABELS: Record<Motion, string> = { none: 'Ingen', fade: 'Seksjoner toner inn' }

export const FAMILY_LABELS: Record<Family, string> = { text: 'Brødtekstskriften', display: 'Visningsskriften', accent: 'Aksentskriften' }

export const HEADER_LABELS: Record<HeaderLayout, string> = {
  bar: 'Logo og meny på én linje',
  menu: 'Logo og «Meny»-knapp',
  centered: 'Logo i midten, meny under',
}

export const FOOTER_LABELS: Record<FooterTone, string> = {
  dark: 'Mørk, med hvit tekst',
  light: 'Lys (tonefargen), med mørk tekst',
}

export const FOOTER_LAYOUT_LABELS: Record<FooterLayout, string> = {
  side: 'Logoen øverst i første kolonne',
  above: 'Logoen på en egen rad over tekst og kolonner',
}

export const FOOTER_BOTTOM_LABELS: Record<FooterBottom, string> = {
  bar: 'Egen linje med strek: copyright til venstre, lenker til høyre',
  line: 'Copyright og lenker på én linje, skilt med |',
}

export const FOOTER_CONTACT_LABELS: Record<FooterContact, string> = {
  show: 'Vis adresse, telefon og e-post',
  hide: 'Ikke vis (brukes fortsatt for søkemotorer)',
}

export const PAGE_TITLE_LABELS: Record<PageTitle, string> = {
  plain: 'Brødsmuler og sidetittel over innholdet',
  band: 'Grått bånd med navnet på seksjonen, midtstilt',
}

export const ARTICLE_LAYOUT_LABELS: Record<ArticleLayout, string> = {
  stacked: 'Tittel, bilde og tekst i én spalte',
  aside: 'Bilde og deling til venstre, tittel og tekst til høyre',
}

export const ARTICLE_IMAGE_LABELS: Record<ArticleImage, string> = {
  natural: 'Bildet i sin egen form',
  portrait: 'Stående 3:4, beskåret rundt fokuspunktet',
}

export const ARTICLE_RELATED_LABELS: Record<ArticleRelated, string> = {
  show: 'Vis tre andre artikler nederst',
  hide: 'Ingen andre artikler nederst',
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
  const footer = { ...base.footer, ...setFields<NonNullable<Theme['footer']>>(a.footer) }
  if (Object.keys(footer).length) out.footer = footer
  if (filled(a.pageTitle)) out.pageTitle = a.pageTitle as never
  const article = { ...base.article, ...setFields<NonNullable<Theme['article']>>(a.article) }
  if (Object.keys(article).length) out.article = article
  if (filled(a.motion)) out.motion = a.motion as never
  const blocks = { ...base.blocks, ...setFields<LookDefaults>(a.blocks) }
  if (Object.keys(blocks).length) out.blocks = blocks
  for (const key of ['containers', 'spacing', 'button', 'card'] as const) {
    const group = { ...base[key], ...setFields(a[key]) }
    if (Object.keys(group).length) out[key] = group as never
  }
  const link: NonNullable<Theme['link']> = { ...base.link }
  if (filled(a.link?.underline)) link.underline = a.link!.underline === 'yes'
  if (a.link?.color === 'text') link.color = 'text'
  else if (a.link?.color === 'brand') delete link.color
  if (Object.keys(link).length) out.link = link
  else delete out.link
  return out
}

/** Why a merged theme may not be published: values the theme check refuses, and text that is hard to read. */
export function appearanceProblems(theme: Theme, t: Translate = norwegian): string[] {
  const problems: string[] = []
  try {
    validateTheme(theme)
  } catch (e) {
    problems.push(...(e as Error).message.replace(/^site\/theme\.json: /, '').split('; ').map((p) => t('Ugyldig verdi: {problem}', { problem: p })))
  }
  // Contrast only between valid colours.
  if (Object.values(theme.colors ?? {}).every((c) => HEX.test(c))) {
    for (const { fg, bg, ratio } of contrastFailures(theme)) {
      problems.push(t('«{fg}» på «{bg}»: {ratio}:1, må være minst 4,5:1', { fg: t(COLOR_LABELS[fg]), bg: t(COLOR_LABELS[bg]), ratio: ratio.toFixed(2).replace('.', ',') }))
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
