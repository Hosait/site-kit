import type { Endpoint, PayloadRequest } from 'payload'
import { addDataAndFileToRequest, commitTransaction, initTransaction, killTransaction } from 'payload'

import { belongsToSite, canPublish } from '@/access/siteAccess'
import { tr, type AdminLanguage, type Translate } from '@/lib/admin-i18n'
import { HOME_ERRORS, MOVE_ERRORS, planHome, planMove, updatesFor, type Position, type TreePage } from '@/lib/page-tree'
import { DEFAULT_LOCALE, isLocale, LOCALES, SINGLE_SITE, type Locale } from '@/lib/sites'
import type { User } from '@/payload-types'

const POSITIONS: Position[] = ['before', 'after', 'inside']

/** Every page the user may see, as the tree needs it; drafts included, so the tree shows what editors see. */
export async function loadTreePages(req: PayloadRequest, locale: Locale): Promise<TreePage[]> {
  const { docs } = await req.payload.find({
    collection: 'pages',
    draft: true,
    depth: 0,
    pagination: false,
    locale,
    select: { title: true, path: true, parent: true, order: true, isHome: true, site: true, _status: true },
    overrideAccess: false,
    user: req.user,
    req,
  })
  return docs.map((d) => ({
    id: d.id,
    title: d.title ?? '',
    path: d.path ?? '',
    parent: (typeof d.parent === 'object' ? d.parent?.id : d.parent) ?? null,
    order: d.order ?? null,
    isHome: Boolean(d.isHome),
    status: d._status === 'published' ? 'published' : 'draft',
    site: String(d.site ?? ''),
  }))
}

const fail = (status: number, message: string) => Response.json({ errors: [{ message }] }, { status })

/**
 * Saves the pages in one transaction, in each of `locales`: all or nothing. A page with changes not yet
 * published is saved in its draft, like `resaveChildren`, so the live page changes when it is published.
 * Returns the error's message, or null.
 */
async function saveAll(req: PayloadRequest, user: User, pages: TreePage[], updates: { id: number; data: Record<string, unknown> }[], locales: Locale[]) {
  const status = new Map(pages.map((p) => [p.id, p.status]))
  const shouldCommit = await initTransaction(req)
  try {
    for (const locale of locales) {
      for (const { id, data } of updates) {
        const live = status.get(id) === 'published'
        await req.payload.update({ collection: 'pages', id, data: live ? data : { ...data, _status: 'draft' }, draft: !live, locale, overrideAccess: false, user, req })
      }
    }
    if (shouldCommit) await commitTransaction(req)
    return null
  } catch (error) {
    if (shouldCommit) await killTransaction(req)
    return error instanceof Error ? error.message : ''
  }
}

/**
 * POST /api/pages/tree-move?locale=no with { id, target, position }: moves a page in «Sidetre».
 * The page gets its new parent and its siblings `order` 10, 20, 30 …, in one transaction. Moving
 * changes live addresses, so it is for those who may publish. A page with changes not yet published
 * moves in its draft, like `resaveChildren`: the live page moves when it is published.
 */
export const pageTreeEndpoint: Endpoint = {
  path: '/tree-move',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const language: AdminLanguage = req.i18n?.language === 'en' ? 'en' : 'nb'
    const t: Translate = (nb, vars) => tr(nb, language, vars)
    const user = req.user as User | null
    if (!user) return fail(401, t('Logg inn for å fortsette.'))
    if (!canPublish(user)) return fail(403, t('Bare de som kan publisere, kan flytte sider.'))
    await addDataAndFileToRequest(req)
    const { id, target, position } = (req.data ?? {}) as { id?: unknown; target?: unknown; position?: unknown }
    if (!Number.isInteger(id) || !Number.isInteger(target) || !POSITIONS.includes(position as Position)) return fail(400, t('Mangler side eller plassering.'))
    const locale: Locale = isLocale(req.locale) ? req.locale : DEFAULT_LOCALE

    const pages = await loadTreePages(req, locale)
    const page = pages.find((p) => p.id === id)
    if (!page || !belongsToSite(user, page.site, SINGLE_SITE)) return fail(404, t('Fant ikke siden.'))
    const plan = planMove(pages, id as number, target as number, position as Position)
    if (typeof plan === 'string') return fail(400, t(MOVE_ERRORS[plan]))

    const failed = await saveAll(req, user, pages, updatesFor(pages, plan), [locale])
    if (failed !== null) return fail(400, failed || t('Kunne ikke flytte siden.'))
    return Response.json({ pages: await loadTreePages(req, locale) })
  },
}

/**
 * POST /api/pages/tree-home with { id }: «Gjør til forside» in «Sidetre». The old home page becomes an
 * ordinary page at the top and the page becomes the home page, in every language, in one
 * transaction. Like a move, it changes live addresses, so it is for those who may publish.
 */
export const pageHomeEndpoint: Endpoint = {
  path: '/tree-home',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const language: AdminLanguage = req.i18n?.language === 'en' ? 'en' : 'nb'
    const t: Translate = (nb, vars) => tr(nb, language, vars)
    const user = req.user as User | null
    if (!user) return fail(401, t('Logg inn for å fortsette.'))
    if (!canPublish(user)) return fail(403, t('Bare de som kan publisere, kan flytte sider.'))
    await addDataAndFileToRequest(req)
    const { id } = (req.data ?? {}) as { id?: unknown }
    if (!Number.isInteger(id)) return fail(400, t('Mangler side eller plassering.'))
    const locale: Locale = isLocale(req.locale) ? req.locale : DEFAULT_LOCALE

    const pages = await loadTreePages(req, locale)
    const page = pages.find((p) => p.id === id)
    if (!page || !belongsToSite(user, page.site, SINGLE_SITE)) return fail(404, t('Fant ikke siden.'))
    const plan = planHome(pages, id as number)
    if (typeof plan === 'string') return fail(400, t(HOME_ERRORS[plan]))

    const failed = await saveAll(req, user, pages, plan, LOCALES)
    if (failed !== null) return fail(400, failed || t('Kunne ikke gjøre siden til forside.'))
    return Response.json({ pages: await loadTreePages(req, locale) })
  },
}
