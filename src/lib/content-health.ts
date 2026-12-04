import type { CollectionSlug, Where } from 'payload'

/**
 * Content checks for the admin's dashboard («Innholdssjekk»): each one counts what needs a fix and
 * links to the list of exactly those documents. Pure: the widget runs the queries.
 */
export type HealthCheck = {
  id: string
  collection: CollectionSlug
  label: string
  /** The database filter for what needs a fix. */
  where?: Where
  /**
   * For fields Payload 3.90 cannot filter on — inside the localized SEO tab, `meta.description`
   * loses its column — read `select` and test each document instead.
   */
  select?: Record<string, unknown>
  /** `targets`: what a link may point to, for the link checks (the widget reads it once). */
  missing?: (doc: Record<string, unknown>, targets?: LinkTargets) => boolean
  /** The check needs `targets`. */
  links?: boolean
}

/** The published pages and articles and the documents, by id: what an internal link may point to. */
export type LinkTargets = Record<'pages' | 'articles' | 'documents', Set<number>>
export const LINK_COLLECTIONS = ['pages', 'articles', 'documents'] as const

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null

const target = (ref: unknown): { relationTo: string; id: number } | null => {
  if (!isObj(ref) || typeof ref.relationTo !== 'string') return null
  const value = isObj(ref.value) ? ref.value.id : ref.value
  return typeof value === 'number' ? { relationTo: ref.relationTo, id: value } : null
}

/**
 * Every internal link in a document's data: link fields (src/fields/link.ts, `type: 'reference'`) and
 * links in rich text (Lexical, `linkType: 'internal'`). Custom addresses are not followed.
 */
export function internalLinks(data: unknown): { relationTo: string; id: number }[] {
  const found: { relationTo: string; id: number }[] = []
  const walk = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(walk)
    if (!isObj(value)) return
    const ref = value.type === 'reference' ? target(value.reference) : value.type === 'link' && isObj(value.fields) && value.fields.linkType === 'internal' ? target(value.fields.doc) : null
    if (ref) found.push(ref)
    Object.values(value).forEach(walk)
  }
  walk(data)
  return found
}

function brokenLink(doc: Obj, targets?: LinkTargets): boolean {
  if (!targets) return false
  return internalLinks(doc).some((l) => l.relationTo in targets && !targets[l.relationTo as keyof LinkTargets].has(l.id))
}

const empty = (field: string): Where => ({ or: [{ [field]: { exists: false } }, { [field]: { equals: '' } }] })
const noDescription = (doc: Record<string, unknown>) => !String((doc.meta as { description?: unknown } | undefined)?.description ?? '').trim()

export const HEALTH_CHECKS: HealthCheck[] = [
  { id: 'alt', collection: 'media', label: 'Bilder uten alternativ tekst', where: { and: [{ mimeType: { contains: 'image' } }, empty('alt')] } },
  { id: 'page-description', collection: 'pages', label: 'Sider uten beskrivelse for søkemotorer', select: { meta: { description: true } }, missing: noDescription },
  { id: 'article-description', collection: 'articles', label: 'Artikler uten beskrivelse for søkemotorer', select: { meta: { description: true } }, missing: noDescription },
  { id: 'article-image', collection: 'articles', label: 'Artikler uten bilde', where: { heroImage: { exists: false } } },
  { id: 'page-title', collection: 'pages', label: 'Sider uten tittel', where: empty('title') },
  // Links to a page, article or document that is gone or not published: visitors get «Fant ikke siden».
  { id: 'page-links', collection: 'pages', label: 'Sider med lenker som ikke virker', select: { layout: true }, missing: brokenLink, links: true },
  { id: 'article-links', collection: 'articles', label: 'Artikler med lenker som ikke virker', select: { content: true }, missing: brokenLink, links: true },
  { id: 'settings-links', collection: 'site-settings', label: 'Meny eller bunntekst med lenker som ikke virker', missing: brokenLink, links: true },
]

/** `where` as the admin's list view reads it from the address: where[or][0][alt][exists]=false. */
export function whereQuery(where: Where, prefix = 'where'): string {
  const parts: string[] = []
  const walk = (value: unknown, key: string) => {
    if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${key}[${i}]`))
    else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(v, `${key}[${k}]`))
    else parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  }
  walk(where, prefix)
  return parts.join('&')
}

/** The admin list of what a check found: by its filter, or by the ids a `missing` test picked. */
export function checkHref(adminRoute: string, check: HealthCheck, ids?: (number | string)[]): string {
  const where: Where = ids ? { id: { in: ids } } : (check.where ?? {})
  return `${adminRoute}/collections/${check.collection}?${whereQuery(where)}`
}
