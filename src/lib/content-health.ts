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
  missing?: (doc: Record<string, unknown>) => boolean
}

const empty = (field: string): Where => ({ or: [{ [field]: { exists: false } }, { [field]: { equals: '' } }] })
const noDescription = (doc: Record<string, unknown>) => !String((doc.meta as { description?: unknown } | undefined)?.description ?? '').trim()

export const HEALTH_CHECKS: HealthCheck[] = [
  { id: 'alt', collection: 'media', label: 'Bilder uten alternativ tekst', where: { and: [{ mimeType: { contains: 'image' } }, empty('alt')] } },
  { id: 'page-description', collection: 'pages', label: 'Sider uten beskrivelse for søkemotorer', select: { meta: { description: true } }, missing: noDescription },
  { id: 'article-description', collection: 'articles', label: 'Artikler uten beskrivelse for søkemotorer', select: { meta: { description: true } }, missing: noDescription },
  { id: 'article-image', collection: 'articles', label: 'Artikler uten bilde', where: { heroImage: { exists: false } } },
  { id: 'page-title', collection: 'pages', label: 'Sider uten tittel', where: empty('title') },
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
