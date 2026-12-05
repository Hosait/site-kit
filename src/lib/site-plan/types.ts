import type { Locale } from '@/lib/sites'
import type { DesignGuideRecord } from '../design-guide/types'

export type Localized<T> = Partial<Record<Locale, T>>
/** Inside block data: { $media: ref } → media id, { $page: ref } → page id,
 *  { $pageLink: ref } → { relationTo: 'pages', value: id }, { $person: ref } / { $document: ref } / { $form: ref } → record id,
 *  { $globalSection: ref } → the id of a global section (only in a `globalSection` block on a page),
 *  { $html: '<p>…</p>' } → Lexical JSON. */
export type PlanValue = unknown
export type PlanBlock = { blockType: string } & Record<string, PlanValue>

export type PlanFormField = {
  type: 'text' | 'email' | 'textarea' | 'number' | 'checkbox' | 'select' | 'country' | 'message'
  name?: string
  label?: Localized<string>
  required?: boolean
  width?: 25 | 33 | 50 | 66 | 75 | 100
  default?: boolean
  options?: { value: string; label: Localized<string> }[]
  /** Only on `message`: the info text. */
  text?: Localized<string>
}
export type PlanForm = {
  ref: string
  title: Localized<string>
  fields: PlanFormField[]
  submitLabel?: Localized<string>
  confirmation: Localized<string>
  /** Days, "keep", or left out for the site default (site/config.ts forms.retentionDays). */
  retention?: number | 'keep'
}

export type SitePlan = {
  version: 1
  site?: string
  source: { url: string; cms?: string }
  media: { ref: string; source: string; alt?: Localized<string>; credit?: string }[]
  people?: { ref: string; name: string; role?: Localized<string>; email?: string; phone?: string; image?: string; bio?: Localized<string> }[]
  documents?: { ref: string; source: string; title: Localized<string>; docType: string; language?: Locale; description?: Localized<string> }[]
  forms?: PlanForm[]
  /** Sections shown on several pages. A page uses one with a `globalSection` block; a global section cannot use another. */
  globalSections?: { ref: string; title: string; layout: Localized<PlanBlock[]> }[]
  /** Page templates («Sidemaler»): sections a new page can start from. `site-builder map` makes one per layout the old site reuses. */
  pageTemplates?: { ref: string; name: string; layout: Localized<PlanBlock[]> }[]
  pages: {
    ref: string
    parent?: string
    isHome?: boolean
    order?: number
    hideFromNav?: boolean
    /** A link back to the parent page above the page's content. */
    backLink?: boolean
    /** The text in the title band (theme `pageTitle: band`) when it should not be the top-level page's title. */
    bandTitle?: Localized<string>
    /** No title band on this page, where the theme otherwise shows one. */
    hideBand?: boolean
    /** A contents list of the text's h2 headings beside it (an «In this page» list on the old site). */
    contents?: boolean
    /** With `contents`: the first section with a heading is an introduction above the list, not in it. */
    contentsIntro?: boolean
    cardImage?: string
    title: Localized<string>
    slug?: Localized<string>
    summary?: Localized<string>
    meta?: Localized<{ title?: string; description?: string; image?: { $media: string } }>
    layout: Localized<PlanBlock[]>
  }[]
  articles?: {
    ref: string
    kind: string
    publishedAt: string
    heroImage?: string
    /** The picture lists and cards show, when it is not the hero image (another crop, another photo). */
    cardImage?: string
    title: Localized<string>
    slug?: Localized<string>
    lead?: Localized<string>
    /** The title and description search engines show, when the old page had its own. */
    meta?: Localized<{ title?: string; description?: string }>
    contentHtml?: Localized<string>
  }[]
  settings: {
    nav: Localized<{ label: string; page: string }[]>
    contact?: Localized<{ label: string; page: string }>
    /** Footer columns: a heading, a short text (HTML, converted like contentHtml) and links; each is optional. */
    footer?: Localized<{ heading?: string; text?: string; links?: { label: string; page?: string; url?: string }[] }[]>
    /** Links on the footer's bottom line, next to the cookie settings (privacy, cookies, complaints). */
    legalLinks?: Localized<{ label: string; page?: string; url?: string }[]>
    copyright?: Localized<string>
    /** HTML under the logo in the footer (converted like contentHtml). */
    footerText?: Localized<string>
    /** Ref of a global section drawn above the footer on every page. */
    footerSection?: string
    phone?: string
    email?: string
    address?: { street?: string; postalCode?: string; city?: string; country?: string }
  }
  redirects?: { from: string; toPage?: string; toArticle?: string; toUrl?: string; permanent?: boolean }[]
  gaps?: { sourceUrl: string; section: string; reason: string }[]
  /** The old site's design as measured by the move (site-builder guide); the admin's «Designmanual». */
  designGuide?: DesignGuideRecord
}
