import type { Endpoint, PayloadRequest } from 'payload'
import { commitTransaction, initTransaction, killTransaction } from 'payload'

import { canPublish } from '@/access/siteAccess'
import { tr, type AdminLanguage } from '@/lib/admin-i18n'
import { idOfItem, isReleaseCollection, RELEASE_ITEM_KINDS, type ReleaseCollection, type ReleaseItem } from '@/lib/releases'
import { DEFAULT_LOCALE } from '@/lib/sites'
import type { User } from '@/payload-types'

/**
 * Publishing a release: every listed document's latest draft is published in one transaction, so
 * either all of it goes live or none of it does. Documents with nothing unpublished are left alone.
 * Each publish is an ordinary save: the publish right, the content checks («Utseende» refuses text
 * that is hard to read), the audit log and revalidation all apply. A scheduled release runs the same
 * code from the job (src/jobs/index.ts), without a user: its scheduler had to be allowed to publish.
 */
type Release = { id: number; title?: string | null; items?: ReleaseItem[] | null; appearance?: boolean | null; status?: string | null }
export type ItemState = { relationTo: ReleaseCollection | 'appearance'; id: number | null; title: string; href: string; pending: boolean; missing: boolean }

const LABEL = RELEASE_ITEM_KINDS

// In the site's main language, whatever the request's: a page's checks (a title or an address) ask
// for it there. Each publish takes the latest draft in every language.
const as = (req: PayloadRequest) => ({ req, depth: 0, locale: DEFAULT_LOCALE, overrideAccess: !req.user, user: req.user ?? undefined })

/** Each item, with whether it has changes that are not published yet. */
export async function itemStates(req: PayloadRequest, release: Release, language: AdminLanguage): Promise<ItemState[]> {
  const admin = req.payload.config.routes.admin
  const t = (nb: string) => tr(nb, language)
  const states = await Promise.all(
    (release.items ?? []).filter((i) => isReleaseCollection(i.relationTo)).map(async (item): Promise<ItemState> => {
      const id = idOfItem(item)
      const doc = (await req.payload.findByID({ collection: item.relationTo, id, draft: true, ...as(req) }).catch(() => null)) as { _status?: string | null; title?: string | null } | null
      const href = item.relationTo === 'pages' ? `${admin}/visual/pages/${id}` : `${admin}/collections/${item.relationTo}/${id}`
      const title = item.relationTo === 'site-settings' ? t(LABEL['site-settings']) : doc?.title || `${t(LABEL[item.relationTo])} ${id}`
      return { relationTo: item.relationTo, id, title, href, pending: doc?._status === 'draft', missing: !doc }
    }),
  )
  if (release.appearance) {
    const look = (await req.payload.findGlobal({ slug: 'appearance', draft: true, ...as(req) }).catch(() => null)) as { _status?: string | null } | null
    states.push({ relationTo: 'appearance', id: null, title: t(LABEL.appearance), href: `${admin}/globals/appearance`, pending: look?._status === 'draft', missing: !look })
  }
  return states
}

/** Publishes the release; on failure nothing is published and the release says why. */
export async function publishRelease(req: PayloadRequest, id: number, language: AdminLanguage): Promise<{ ok: boolean; message: string }> {
  const t = (nb: string, vars?: Record<string, string | number>) => tr(nb, language, vars)
  const release = (await req.payload.findByID({ collection: 'releases', id, ...as(req) })) as Release
  if (release.status === 'published') return { ok: false, message: t('Utgivelsen er allerede publisert.') }
  const items = await itemStates(req, release, language)
  const gone = items.find((i) => i.missing)
  const shouldCommit = await initTransaction(req)
  let current = ''
  try {
    if (gone) throw new Error(t('Fant ikke «{name}». Fjern den fra utgivelsen.', { name: gone.title }))
    let count = 0
    for (const item of items.filter((i) => i.pending)) {
      current = item.title
      if (item.relationTo === 'appearance') await req.payload.updateGlobal({ slug: 'appearance', data: { _status: 'published' }, ...as(req) })
      else await req.payload.update({ collection: item.relationTo, id: item.id!, data: { _status: 'published' }, ...as(req) })
      count += 1
    }
    current = ''
    const message = count === 0 ? t('Ingenting å publisere: alt i utgivelsen var allerede publisert.') : t('{n} publisert sammen.', { n: count })
    await req.payload.update({
      collection: 'releases',
      id,
      data: { status: 'published', publishedAt: new Date().toISOString(), publishedBy: (req.user as User | null)?.id ?? null, result: message },
      req,
      overrideAccess: true,
      context: { releasePublished: true },
    })
    if (shouldCommit) await commitTransaction(req)
    return { ok: true, message }
  } catch (error) {
    if (shouldCommit) await killTransaction(req)
    const why = error instanceof Error ? error.message : String(error)
    const message = current ? t('Ingenting ble publisert. «{name}» kunne ikke publiseres: {why}', { name: current, why }) : t('Ingenting ble publisert: {why}', { why })
    await req.payload.update({ collection: 'releases', id, data: { status: 'failed', result: message }, req, overrideAccess: true, context: { releasePublished: true } }).catch(() => null)
    return { ok: false, message }
  }
}

const languageOf = (req: PayloadRequest): AdminLanguage => (req.i18n?.language === 'en' ? 'en' : 'nb')
const fail = (status: number, message: string) => Response.json({ errors: [{ message }] }, { status })
const idParam = (req: PayloadRequest) => Number(req.routeParams?.id)

/** POST /api/releases/:id/publish: «Publiser utgivelsen nå». */
export const publishReleaseEndpoint: Endpoint = {
  path: '/:id/publish',
  method: 'post',
  handler: async (req) => {
    const user = req.user as User | null
    const language = languageOf(req)
    if (!user) return fail(401, tr('Logg inn for å publisere.', language))
    if (!canPublish(user)) return fail(403, tr('Bare de som kan publisere, kan publisere en utgivelse.', language))
    const id = idParam(req)
    // Read with the user's own access: a release on another site is not found.
    const found = await req.payload.findByID({ collection: 'releases', id, depth: 0, req, overrideAccess: false, user }).catch(() => null)
    if (!found) return fail(404, tr('Fant ikke utgivelsen.', language))
    const result = await publishRelease(req, id, language)
    return Response.json(result, { status: result.ok ? 200 : 409 })
  },
}

/** GET /api/releases/:id/items: what the release holds, and what in it is not published yet. */
export const releaseItemsEndpoint: Endpoint = {
  path: '/:id/items',
  method: 'get',
  handler: async (req) => {
    const user = req.user as User | null
    if (!user) return fail(401, tr('Logg inn for å publisere.', languageOf(req)))
    const release = (await req.payload.findByID({ collection: 'releases', id: idParam(req), depth: 0, req, overrideAccess: false, user }).catch(() => null)) as Release | null
    if (!release) return fail(404, tr('Fant ikke utgivelsen.', languageOf(req)))
    return Response.json({ items: await itemStates(req, release, languageOf(req)) })
  },
}
