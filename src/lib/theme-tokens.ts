/**
 * Optional design tokens in site/theme.json, so a rebuilt site can match the old site's look:
 * typography, containers, section spacing, buttons, cards, links, site style classes, the
 * default look of blocks that have looks (src/lib/looks.ts), the header and footer, the page title,
 * the article layout and motion.
 * Every group is optional; without it the kit's own CSS (globals.css) applies unchanged.
 * The values end up in a <style> tag, so each one is checked against a narrow pattern here.
 */

import { LOOKS, type LookBlock, type LookDefaults } from './looks'

export const TYPE_KEYS = ['body', 'display', 'h2', 'h3', 'h4', 'h5', 'lead', 'eyebrow', 'small', 'figure', 'title'] as const
export type TypeKey = (typeof TYPE_KEYS)[number]
export const TRANSFORMS = ['none', 'uppercase', 'lowercase', 'capitalize'] as const
export type Transform = (typeof TRANSFORMS)[number]
/** The site's font slots (site/fonts.ts): text is siteFont, display and accent are optional. */
export const FAMILIES = ['text', 'display', 'accent'] as const
export type Family = (typeof FAMILIES)[number]
/** bar: logo, menu and buttons in one row. menu: logo and a Menu button that opens the whole
 * menu on every screen size. centered: logo in the middle, the menu centred under it. */
export const HEADER_LAYOUTS = ['bar', 'menu', 'centered'] as const
export type HeaderLayout = (typeof HEADER_LAYOUTS)[number]
/** dark: white text on the ink colour. light: ink text on the tint colour. */
export const FOOTER_TONES = ['dark', 'light'] as const
export type FooterTone = (typeof FOOTER_TONES)[number]
/** side: the logo at the top of the first column. above: the logo on a row of its own over the text and columns. */
export const FOOTER_LAYOUTS = ['side', 'above'] as const
export type FooterLayout = (typeof FOOTER_LAYOUTS)[number]
/** bar: a ruled bottom bar, copyright on the left and links on the right. line: copyright and links on one line, split by «|». */
export const FOOTER_BOTTOMS = ['bar', 'line'] as const
export type FooterBottom = (typeof FOOTER_BOTTOMS)[number]
/** show: address, phone and email under the footer text. hide: not shown (still used for search engines). */
export const FOOTER_CONTACTS = ['show', 'hide'] as const
export type FooterContact = (typeof FOOTER_CONTACTS)[number]
/** The footer's options and their values, checked by validateTheme. */
const FOOTER_OPTIONS = { tone: FOOTER_TONES, layout: FOOTER_LAYOUTS, bottom: FOOTER_BOTTOMS, contact: FOOTER_CONTACTS } as const
/** plain: breadcrumbs and the page's title over the content. band: a grey band with the name of
 * the page's top-level section, centred, in place of the breadcrumbs. */
export const PAGE_TITLES = ['plain', 'band'] as const
export type PageTitle = (typeof PAGE_TITLES)[number]
/** stacked: title, image and text in one column. aside: the image and share links on the left,
 * the title and text on the right. */
export const ARTICLE_LAYOUTS = ['stacked', 'aside'] as const
export type ArticleLayout = (typeof ARTICLE_LAYOUTS)[number]
/** Whether an article ends with links to three other articles. */
export const ARTICLE_RELATED = ['show', 'hide'] as const
export type ArticleRelated = (typeof ARTICLE_RELATED)[number]
/** The picture in the aside layout: natural, at its own shape; portrait, cut to an upright 3:4 from its focal point. */
export const ARTICLE_IMAGES = ['natural', 'portrait'] as const
export type ArticleImage = (typeof ARTICLE_IMAGES)[number]
/** fade: sections fade in as they scroll into view (never with reduced motion). */
export const MOTIONS = ['none', 'fade'] as const
export type Motion = (typeof MOTIONS)[number]
const FONT_VAR: Record<Family, string> = { text: 'var(--font-sans)', display: 'var(--font-display)', accent: 'var(--font-accent)' }

export type TypeStyle = {
  /** Which of the site's fonts this style uses; without it, the text font. */
  family?: Family
  /** Font size from the md breakpoint up (or everywhere without sizeMobile). */
  size?: string
  sizeMobile?: string
  lineHeight?: string
  weight?: number
  letterSpacing?: string
  transform?: Transform
}

export const SHADOWS = {
  none: 'none',
  sm: '0 1px 2px rgb(0 0 0 / 0.06), 0 1px 3px rgb(0 0 0 / 0.1)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
} as const
type Shadow = keyof typeof SHADOWS

export type ThemeTokens = {
  typography?: Partial<Record<TypeKey, TypeStyle>>
  /** Page frame widths, and the side margin inside them: gutterMobile below 48rem, gutter from there up (kit: 1rem, 2rem). */
  containers?: { text?: string; content?: string; wide?: string; gutter?: string; gutterMobile?: string }
  /** Section spacing for the S/M/L/XL choices in a block's «Seksjonsoppsett». */
  spacing?: { s?: string; m?: string; l?: string; xl?: string }
  button?: { paddingX?: string; paddingY?: string; weight?: number; transform?: Transform; borderWidth?: string }
  card?: { radius?: string; shadow?: Shadow; borderWidth?: string }
  /** color text: links in the text's own colour (kit: the brand's text colour). */
  link?: { underline?: boolean; color?: 'text' }
  /** Classes defined in site/styles.css that editors may pick per section. Names start with «site-». */
  styleClasses?: { name: string; label: string }[]
  /** The site's look for each block that has looks, e.g. { "stats": "boxed" }. */
  blocks?: LookDefaults
  /** The header bar: its height with the bottom line, the inset of logo and buttons from the window's
   * edges, and the logo's height; *Mobile below 48rem (kit: 4rem/5rem high, the page gutter, 1.75rem/2rem logo). */
  header?: { layout?: HeaderLayout; height?: string; heightMobile?: string; gutter?: string; gutterMobile?: string; logoHeight?: string; logoHeightMobile?: string }
  footer?: { tone?: FooterTone; layout?: FooterLayout; bottom?: FooterBottom; contact?: FooterContact }
  pageTitle?: PageTitle
  /** The page-title band's space above and below the title (kit: 2.5rem, 3.5rem from 48rem). */
  titleBand?: { padding?: string; paddingMobile?: string }
  /** top / topMobile: the space between the header and an article's first content (kit: 3rem/2rem aside, 5rem/2.5rem stacked).
   * bottom / bottomMobile: the space below an article's text, before what follows (kit: 3rem).
   * titleLift: in the aside layout, how far above the picture's middle the title block's middle sits (kit: 0, centred).
   * shareSize / shareSizeMobile / shareGap: the round share buttons, and the «follow us» icons, and the space between them (kit: 2.75rem, 0.25rem; never under 2.75rem).
   * titleInset: the title block's indent in its column (from 48rem; kit: 0).
   * titleTopMobile: the space between the picture and the title below it on phones (kit: 2rem).
   * shareTop / shareTopMobile: the space above the share buttons: below the picture, on phones below the title block (kit: 2rem).
   * textTop / textTopMobile: in the aside layout, the space above the text, below the share buttons (kit: 2rem). */
  article?: {
    layout?: ArticleLayout
    related?: ArticleRelated
    image?: ArticleImage
    top?: string
    topMobile?: string
    bottom?: string
    bottomMobile?: string
    titleLift?: string
    titleInset?: string
    titleTopMobile?: string
    shareTop?: string
    shareTopMobile?: string
    shareSize?: string
    shareSizeMobile?: string
    shareGap?: string
    textTop?: string
    textTopMobile?: string
  }
  /** A tinted text box beside an image (image-and-text «panel»): its inner space (kit: 2rem, 2.5rem from 48rem). */
  panel?: { padding?: string; paddingMobile?: string }
  /** The hero «panel» (a photo beside a tinted text box; above it on phones): gap / gapMobile between
   * photo and box (kit: 0.75rem); padding / paddingMobile, the box's inner space as CSS padding of one
   * to four lengths (kit: 3rem 2.5rem, 2rem 1.5rem on phones); ratio / ratioMobile, the photo's shape
   * such as 4/3 (kit: as tall as the box from 48rem, 4/3 on phones); bleedMobile: photo and box reach
   * the screen's edges on phones (kit: false). */
  heroPanel?: { gap?: string; gapMobile?: string; padding?: string; paddingMobile?: string; ratio?: string; ratioMobile?: string; bleedMobile?: boolean }
  /** Text blocks: trimFirst takes away the space above a text's first heading or paragraph, for sites
   * whose sections start with their text (kit: false, the heading keeps its space).
   * hyphens: auto lets the browser break long words in the large headings (kit); manual breaks them
   * only where the text has a soft hyphen, as most sites do. */
  text?: { trimFirst?: boolean; hyphens?: 'auto' | 'manual' }
  motion?: Motion
}

/** The kit's default section spacing (also in globals.css as --space-*). */
export const DEFAULT_SPACING = { s: '1.5rem', m: '3rem', l: '5rem', xl: '7rem' } as const
/** The kit's page frame, buttons and cards without tokens (globals.css: --container-*, --gutter*, .btn). */
export const DEFAULT_CONTAINERS = { text: '40rem', content: '72rem', wide: '88rem', gutter: '2rem', gutterMobile: '1rem' } as const
export const DEFAULT_BUTTON = { paddingX: '1.5rem', paddingY: '0.625rem', weight: 500, transform: 'none', borderWidth: '1px' } as const
export const SHADOW_KEYS = Object.keys(SHADOWS) as Shadow[]

export const LENGTH = /^\d+(\.\d+)?(px|rem)$/
export const SIGNED_LENGTH = /^-?\d+(\.\d+)?(px|rem|em)$/
export const LINE_HEIGHT = /^\d+(\.\d+)?(px|rem)?$/
/** CSS padding: one to four px or rem lengths. */
const PADDING = /^\d+(\.\d+)?(px|rem)( \d+(\.\d+)?(px|rem)){0,3}$/
/** An aspect ratio, width/height: 4/3, 1.42/1. */
const RATIO = /^\d+(\.\d+)?\/\d+(\.\d+)?$/
const STYLE_CLASS = /^site-[a-z0-9-]{1,40}$/
const isWeight = (v: unknown) => Number.isInteger(v) && (v as number) >= 100 && (v as number) <= 900 && (v as number) % 100 === 0

function checkLengths(obj: Record<string, unknown> | undefined, keys: string[], re: RegExp, path: string, problems: string[]) {
  for (const k of keys) {
    const v = obj?.[k]
    if (v !== undefined && (typeof v !== 'string' || !re.test(v))) problems.push(`${path}.${k} must be a ${re === LENGTH ? 'px or rem length' : 'length'}`)
  }
}

/** Problems with the optional token groups (empty when they are valid or absent). */
export function tokenProblems(input: unknown): string[] {
  const t = (input ?? {}) as Record<string, Record<string, unknown> | undefined>
  const problems: string[] = []
  const typography = t.typography as Record<string, Record<string, unknown>> | undefined
  for (const key of Object.keys(typography ?? {})) {
    if (!(TYPE_KEYS as readonly string[]).includes(key)) {
      problems.push(`typography.${key} is not one of ${TYPE_KEYS.join(', ')}`)
      continue
    }
    const s = typography![key]
    checkLengths(s, ['size', 'sizeMobile'], LENGTH, `typography.${key}`, problems)
    checkLengths(s, ['letterSpacing'], SIGNED_LENGTH, `typography.${key}`, problems)
    checkLengths(s, ['lineHeight'], LINE_HEIGHT, `typography.${key}`, problems)
    if (s?.weight !== undefined && !isWeight(s.weight)) problems.push(`typography.${key}.weight must be 100–900 in steps of 100`)
    if (s?.transform !== undefined && !(TRANSFORMS as readonly string[]).includes(s.transform as string)) problems.push(`typography.${key}.transform must be ${TRANSFORMS.join(', ')}`)
    if (s?.family !== undefined && !(FAMILIES as readonly string[]).includes(s.family as string)) problems.push(`typography.${key}.family must be ${FAMILIES.join(', ')}`)
  }
  checkLengths(t.containers, ['text', 'content', 'wide', 'gutter', 'gutterMobile'], LENGTH, 'containers', problems)
  checkLengths(t.header, ['height', 'heightMobile', 'gutter', 'gutterMobile', 'logoHeight', 'logoHeightMobile'], LENGTH, 'header', problems)
  checkLengths(t.article, ['top', 'topMobile', 'bottom', 'bottomMobile', 'titleLift', 'titleInset', 'titleTopMobile', 'shareTop', 'shareTopMobile', 'shareSize', 'shareSizeMobile', 'shareGap', 'textTop', 'textTopMobile'], LENGTH, 'article', problems)
  checkLengths(t.panel, ['padding', 'paddingMobile'], LENGTH, 'panel', problems)
  checkLengths(t.titleBand, ['padding', 'paddingMobile'], LENGTH, 'titleBand', problems)
  checkLengths(t.heroPanel, ['gap', 'gapMobile'], LENGTH, 'heroPanel', problems)
  for (const k of ['padding', 'paddingMobile'] as const) {
    const v = t.heroPanel?.[k]
    if (v !== undefined && (typeof v !== 'string' || !PADDING.test(v))) problems.push(`heroPanel.${k} must be one to four px or rem lengths`)
  }
  for (const k of ['ratio', 'ratioMobile'] as const) {
    const v = t.heroPanel?.[k]
    if (v !== undefined && (typeof v !== 'string' || !RATIO.test(v))) problems.push(`heroPanel.${k} must be a width/height ratio such as 4/3`)
  }
  if (t.heroPanel?.bleedMobile !== undefined && typeof t.heroPanel.bleedMobile !== 'boolean') problems.push('heroPanel.bleedMobile must be true or false')
  checkLengths(t.spacing, ['s', 'm', 'l', 'xl'], LENGTH, 'spacing', problems)
  checkLengths(t.button, ['paddingX', 'paddingY', 'borderWidth'], LENGTH, 'button', problems)
  if (t.button?.weight !== undefined && !isWeight(t.button.weight)) problems.push('button.weight must be 100–900 in steps of 100')
  if (t.button?.transform !== undefined && !(TRANSFORMS as readonly string[]).includes(t.button.transform as string)) problems.push(`button.transform must be ${TRANSFORMS.join(', ')}`)
  checkLengths(t.card, ['radius', 'borderWidth'], LENGTH, 'card', problems)
  if (t.card?.shadow !== undefined && !Object.hasOwn(SHADOWS, t.card.shadow as string)) problems.push(`card.shadow must be ${Object.keys(SHADOWS).join(', ')}`)
  if (t.link?.underline !== undefined && typeof t.link.underline !== 'boolean') problems.push('link.underline must be true or false')
  if (t.link?.color !== undefined && t.link.color !== 'text') problems.push('link.color must be text')
  if (t.text?.trimFirst !== undefined && typeof t.text.trimFirst !== 'boolean') problems.push('text.trimFirst must be true or false')
  if (t.text?.hyphens !== undefined && t.text.hyphens !== 'auto' && t.text.hyphens !== 'manual') problems.push('text.hyphens must be auto or manual')
  const blocks = t.blocks as Record<string, unknown> | undefined
  for (const key of Object.keys(blocks ?? {})) {
    if (!Object.hasOwn(LOOKS, key)) {
      problems.push(`blocks.${key} is not one of ${Object.keys(LOOKS).join(', ')}`)
      continue
    }
    const list = LOOKS[key as LookBlock] as readonly string[]
    if (!list.includes(blocks![key] as string)) problems.push(`blocks.${key} must be ${list.join(', ')}`)
  }
  const layout = t.header?.layout
  if (layout !== undefined && !(HEADER_LAYOUTS as readonly unknown[]).includes(layout)) problems.push(`header.layout must be ${HEADER_LAYOUTS.join(', ')}`)
  for (const [key, list] of Object.entries(FOOTER_OPTIONS)) {
    const v = (t.footer as Record<string, unknown> | undefined)?.[key]
    if (v !== undefined && !(list as readonly unknown[]).includes(v)) problems.push(`footer.${key} must be ${list.join(', ')}`)
  }
  const pageTitle = t.pageTitle as unknown
  if (pageTitle !== undefined && !(PAGE_TITLES as readonly unknown[]).includes(pageTitle)) problems.push(`pageTitle must be ${PAGE_TITLES.join(', ')}`)
  const al = t.article?.layout
  if (al !== undefined && !(ARTICLE_LAYOUTS as readonly unknown[]).includes(al)) problems.push(`article.layout must be ${ARTICLE_LAYOUTS.join(', ')}`)
  const ar = t.article?.related
  if (ar !== undefined && !(ARTICLE_RELATED as readonly unknown[]).includes(ar)) problems.push(`article.related must be ${ARTICLE_RELATED.join(', ')}`)
  const ai = t.article?.image
  if (ai !== undefined && !(ARTICLE_IMAGES as readonly unknown[]).includes(ai)) problems.push(`article.image must be ${ARTICLE_IMAGES.join(', ')}`)
  const motion = t.motion as unknown
  if (motion !== undefined && !(MOTIONS as readonly unknown[]).includes(motion)) problems.push(`motion must be ${MOTIONS.join(', ')}`)
  const classes = t.styleClasses as unknown
  if (classes !== undefined) {
    if (!Array.isArray(classes)) problems.push('styleClasses must be a list of { name, label }')
    else {
      const seen = new Set<string>()
      classes.forEach((c, i) => {
        const name = (c as { name?: unknown })?.name
        const label = (c as { label?: unknown })?.label
        if (typeof name !== 'string' || !STYLE_CLASS.test(name)) problems.push(`styleClasses[${i}].name must start with «site-» (a-z, 0-9, -)`)
        else if (seen.has(name)) problems.push(`styleClasses[${i}].name «${name}» is listed twice`)
        else seen.add(name)
        if (typeof label !== 'string' || !label.trim() || label.length > 60) problems.push(`styleClasses[${i}].label must be 1–60 characters`)
      })
    }
  }
  return problems
}

// Rich text from the CMS (.prose-site) sets its own sizes in the kit, so body and heading
// tokens name it too.
const SELECTOR: Record<TypeKey, string> = {
  body: 'body,.prose-site',
  display: '.t-display',
  h2: '.t-h2,.prose-site h2',
  h3: '.t-h3,.prose-site h3',
  h4: '.t-h4,.prose-site h4',
  h5: '.t-h5,.prose-site h5',
  lead: '.t-lead',
  eyebrow: '.t-eyebrow',
  small: '.t-small',
  figure: '.t-figure',
  // Article titles carry .t-title beside their heading class; last, so it wins when the theme sets it.
  title: '.t-title',
}

const decl = (prop: string, v: string | number | undefined) => (v === undefined ? '' : `${prop}:${v};`)

/**
 * CSS for the tokens that are set. It goes in the inline <style> tag, which is not in a cascade
 * layer, so it wins over the kit's layered component classes without !important.
 */
// Sections fade in over their first 10rem into view. CSS only (scroll-driven), so a browser
// without it, or a visitor who asks for reduced motion, sees every section as it is.
const FADE =
  '@keyframes kit-fade{from{opacity:0;translate:0 1.5rem}}' +
  '@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:view()){' +
  'main section:not(section section){animation:kit-fade linear both;animation-timeline:view();animation-range:entry 0% entry 10rem;}}}'

export function tokensToCss(t: ThemeTokens): string {
  const base: string[] = []
  const desktop: string[] = []
  const vars: string[] = []
  for (const key of TYPE_KEYS) {
    const s = t.typography?.[key]
    if (!s) continue
    const mobileSize = s.sizeMobile ?? s.size
    const rule = decl('font-family', s.family && FONT_VAR[s.family]) + decl('font-size', mobileSize) + decl('line-height', s.lineHeight) + decl('font-weight', s.weight) + decl('letter-spacing', s.letterSpacing) + decl('text-transform', s.transform)
    if (rule) base.push(`${SELECTOR[key]}{${rule}}`)
    if (s.sizeMobile && s.size) desktop.push(`${SELECTOR[key]}{font-size:${s.size};}`)
  }
  if (t.containers?.text) vars.push(`--container-text:${t.containers.text};`)
  if (t.containers?.content) vars.push(`--container-content:${t.containers.content};`)
  if (t.containers?.wide) vars.push(`--container-wide:${t.containers.wide};`)
  if (t.containers?.gutter) vars.push(`--gutter:${t.containers.gutter};`)
  if (t.containers?.gutterMobile) vars.push(`--gutter-mobile:${t.containers.gutterMobile};`)
  const HEADER_VARS = { height: '--header-h', heightMobile: '--header-h-mobile', gutter: '--header-gutter', gutterMobile: '--header-gutter-mobile', logoHeight: '--logo-h', logoHeightMobile: '--logo-h-mobile' } as const
  for (const [k, v] of Object.entries(HEADER_VARS) as [keyof typeof HEADER_VARS, string][]) if (t.header?.[k]) vars.push(`${v}:${t.header[k]};`)
  if (t.article?.top) vars.push(`--article-top:${t.article.top};`)
  if (t.article?.topMobile) vars.push(`--article-top-mobile:${t.article.topMobile};`)
  if (t.article?.bottom) vars.push(`--article-bottom:${t.article.bottom};`)
  if (t.article?.bottomMobile) vars.push(`--article-bottom-mobile:${t.article.bottomMobile};`)
  if (t.article?.titleLift) vars.push(`--article-title-lift:${t.article.titleLift};`)
  if (t.article?.titleInset) vars.push(`--article-title-inset:${t.article.titleInset};`)
  if (t.article?.titleTopMobile) vars.push(`--article-title-top-mobile:${t.article.titleTopMobile};`)
  if (t.article?.shareTop) vars.push(`--article-share-top:${t.article.shareTop};`)
  if (t.article?.shareTopMobile) vars.push(`--article-share-top-mobile:${t.article.shareTopMobile};`)
  if (t.article?.shareSize) vars.push(`--share-size:${t.article.shareSize};`)
  if (t.article?.shareSizeMobile) vars.push(`--share-size-mobile:${t.article.shareSizeMobile};`)
  if (t.article?.shareGap) vars.push(`--share-gap:${t.article.shareGap};`)
  if (t.article?.textTop) vars.push(`--article-text-top:${t.article.textTop};`)
  if (t.article?.textTopMobile) vars.push(`--article-text-top-mobile:${t.article.textTopMobile};`)
  if (t.panel?.padding) vars.push(`--panel-pad:${t.panel.padding};`)
  if (t.panel?.paddingMobile) vars.push(`--panel-pad-mobile:${t.panel.paddingMobile};`)
  if (t.titleBand?.padding) vars.push(`--title-band-pad:${t.titleBand.padding};`)
  if (t.titleBand?.paddingMobile) vars.push(`--title-band-pad-mobile:${t.titleBand.paddingMobile};`)
  const hp = t.heroPanel
  if (hp?.gap) vars.push(`--hero-panel-gap:${hp.gap};`)
  if (hp?.gapMobile) vars.push(`--hero-panel-gap-mobile:${hp.gapMobile};`)
  if (hp?.padding) vars.push(`--hero-panel-pad:${hp.padding};`)
  if (hp?.paddingMobile) vars.push(`--hero-panel-pad-mobile:${hp.paddingMobile};`)
  if (hp?.ratio) vars.push(`--hero-panel-ratio:${hp.ratio};`)
  if (hp?.ratioMobile) vars.push(`--hero-panel-ratio-mobile:${hp.ratioMobile};`)
  if (hp?.bleedMobile) vars.push('--hero-panel-edge-mobile:0px;')
  for (const k of ['s', 'm', 'l', 'xl'] as const) if (t.spacing?.[k]) vars.push(`--space-${k}:${t.spacing[k]};`)
  const b = t.button
  if (b) {
    const padding = b.paddingY || b.paddingX ? `padding:${b.paddingY ?? '0.625rem'} ${b.paddingX ?? '1.5rem'};` : ''
    const rule = padding + decl('font-weight', b.weight) + decl('text-transform', b.transform) + decl('border-width', b.borderWidth)
    if (rule) base.push(`.btn{${rule}}`)
  }
  const c = t.card
  if (c) {
    const rule = decl('border-radius', c.radius) + decl('box-shadow', c.shadow && SHADOWS[c.shadow]) + (c.borderWidth ? `border:${c.borderWidth} solid rgb(0 0 0 / 0.1);` : '')
    if (rule) base.push(`.kit-card{${rule}}`)
  }
  // A link a block draws without a line (no-underline: card titles, list links) keeps that.
  if (t.link?.underline !== undefined) base.push(`main a:not(.btn):not(.link-arrow):not(.no-underline){text-decoration:${t.link.underline ? 'underline' : 'none'};}`)
  // Links in running text only: buttons and icon links keep their own colours.
  if (t.link?.color === 'text') base.push('main :is(p,.prose-site) a:not(.btn):not(.link-arrow){color:inherit;}')
  if (t.text?.trimFirst) base.push('.prose-site>:first-child{margin-top:0;}')
  if (t.text?.hyphens === 'manual') base.push('.t-display,.t-h2{hyphens:manual;}')
  if (t.motion === 'fade') base.push(FADE)
  return (vars.length ? `:root{${vars.join('')}}` : '') + base.join('') + (desktop.length ? `@media (min-width:48rem){${desktop.join('')}}` : '')
}

/** Problems with site/styles.css: it must load nothing from elsewhere and stay small. */
export function checkSiteStyles(css: string): string[] {
  const problems: string[] = []
  if (Buffer.byteLength(css, 'utf8') > 50 * 1024) problems.push('site/styles.css is larger than 50 KB')
  const checks: [RegExp, string][] = [
    [/@import/i, '@import (load styles from the kit or write them here)'],
    [/url\(\s*["']?\s*(?:[a-z][a-z0-9+.-]*:|[\\/]{2})/i, 'url() to another site or scheme (use /brand/… files)'],
    [/image-set\s*\(/i, 'image-set() (use url() with a /brand/… file)'],
    [/expression\s*\(|behavior\s*:|-moz-binding/i, 'an old script-in-CSS feature (expression, behavior, -moz-binding)'],
    [/\\/, 'a backslash (a CSS escape could spell @import or url())'],
    [/<\/?style/i, 'a <style> tag'],
  ]
  // Both as written and without comments: a comment can split a token (u/**/rl(), and a "/*" inside a
  // string can make a naive comment strip hide real code after it.
  const stripped = css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, '')
  for (const [re, what] of checks) if (re.test(css) || re.test(stripped)) problems.push(`site/styles.css has ${what}`)
  return problems
}
