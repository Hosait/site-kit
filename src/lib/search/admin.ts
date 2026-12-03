import type { Endpoint, PayloadRequest, Where } from 'payload'

import { isAdmin } from '@/access/siteAccess'
import { tr, type AdminLanguage } from '@/lib/admin-i18n'
import { DEFAULT_LOCALE, DEFAULT_SITE, isLocale, isSiteKey, type Locale, SINGLE_SITE } from '@/lib/sites'
import type { User } from '@/payload-types'

import type { SearchKind } from './indexer'
import { search } from './query'

/**
 * Search in the admin: find the page, article, person or document to change. Full text comes from
 * the site search index (published content, src/lib/search/query.ts); titles are also matched
 * directly in the collections, so drafts that were never published are found too.
 */

/** The collection a hit is edited in. */
export const COLLECTION_OF: Record<SearchKind, 'pages' | 'articles' | 'documents' | 'people'> = {
  page: 'pages',
  article: 'articles',
  document: 'documents',
  person: 'people',
}

export type AdminHit = {
  kind: SearchKind
  /** The document's ID in its collection. */
  id: number
  title: string
  /** The site it belongs to (a document's first site). */
  site: string | null
  /** The address on the site, when there is one. */
  path: string | null
  /** Words around the match, with the match between ⟦ and ⟧; empty for a title match. */
  snippet: string
  /** Only a draft: not published yet. */
  draft: boolean
}

const LIMIT = 12
const PER_COLLECTION = 5

/**
 * Whether the user sees a hit on these sites: admins and one-site kits see all, editors their own
 * sites; a hit with no site (a document for every site) is seen by all.
 */
export function seesSite(user: Pick<User, 'role' | 'sites'>, sites: string[], singleSite = SINGLE_SITE): boolean {
  if (singleSite || isAdmin(user as User) || sites.length === 0) return true
  const own = (user.sites ?? []) as string[]
  return sites.some((s) => own.includes(s))
}

/** Title matches first (what the editor types is usually the name), then full-text hits, each document once. */
export function mergeHits(titleHits: AdminHit[], textHits: AdminHit[], limit = LIMIT): AdminHit[] {
  const seen = new Set<string>()
  const out: AdminHit[] = []
  for (const hit of [...titleHits, ...textHits]) {
    const key = `${hit.kind}:${hit.id}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(hit)
    if (out.length === limit) break
  }
  return out
}

type TitleSource = { kind: SearchKind; field: 'title' | 'name'; path: (doc: Record<string, unknown>) => string | null }
const TITLE_SOURCES: TitleSource[] = [
  { kind: 'page', field: 'title', path: (d) => (typeof d.path === 'string' ? d.path || '/' : null) },
  { kind: 'article', field: 'title', path: (d) => (typeof d.slug === 'string' ? d.slug : null) },
  { kind: 'person', field: 'name', path: () => null },
  { kind: 'document', field: 'title', path: () => null },
]

/** Documents whose title (a person's name) holds every word of the query, drafts included. */
async function titleMatches(req: PayloadRequest, user: User, q: string, locale: Locale): Promise<AdminHit[]> {
  const lists = await Promise.all(
    TITLE_SOURCES.map(async ({ kind, field, path }) => {
      const where: Where = { [field]: { like: q } }
      const res = await req.payload
        .find({ collection: COLLECTION_OF[kind], where, locale, draft: true, depth: 0, limit: PER_COLLECTION, overrideAccess: false, req })
        .catch(() => ({ docs: [] }))
      return res.docs.flatMap((doc): AdminHit[] => {
        const d = doc as unknown as Record<string, unknown>
        const sites = (Array.isArray(d.sites) ? d.sites : [d.site]).filter((x): x is string => typeof x === 'string')
        if (!seesSite(user, sites)) return []
        return [{ kind, id: Number(d.id), title: String(d[field] ?? ''), site: sites[0] ?? null, path: path(d), snippet: '', draft: d._status === 'draft' }]
      })
    }),
  )
  return lists.flat()
}

export async function adminSearch(req: PayloadRequest, user: User, q: string, locale: Locale): Promise<AdminHit[]> {
  const own = user.sites?.find(isSiteKey) ?? DEFAULT_SITE
  const [titles, text] = await Promise.all([
    titleMatches(req, user, q, locale),
    search(req.payload, { q, locale, current: own, limit: LIMIT }).catch(() => null),
  ])
  const textHits = (text?.hits ?? [])
    .filter((h) => seesSite(user, h.sites))
    .map((h): AdminHit => ({ kind: h.kind, id: h.docId, title: h.title, site: h.site, path: h.path, snippet: h.snippet, draft: false }))
  return mergeHits(titles, textHits)
}

/** GET /api/admin-search?q=…&locale=…: for anyone signed in to the admin. */
export const adminSearchEndpoint: Endpoint = {
  path: '/admin-search',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    const language: AdminLanguage = req.i18n?.language === 'en' ? 'en' : 'nb'
    const user = req.user as User | null
    if (!user?.role) return Response.json({ error: tr('Logg inn for å søke.', language) }, { status: 401 })
    const params = req.searchParams
    const q = String(params?.get('q') ?? '').trim().slice(0, 100)
    const locale = params?.get('locale')
    if (q.length < 2) return Response.json({ hits: [] })
    const hits = await adminSearch(req, user, q, isLocale(locale) ? locale : DEFAULT_LOCALE)
    return Response.json({ hits })
  },
}
