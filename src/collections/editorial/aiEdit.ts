import type { Endpoint, PayloadRequest } from 'payload'
import { addDataAndFileToRequest } from 'payload'
import themeJson from '@site/theme.json'

import { belongsToSite, canEditContent } from '@/access/siteAccess'
import { pageBlocks } from '@/blocks/configs'
import { canChangeAppearance } from '@/collections/Appearance'
import type { Applied, Block } from '@/lib/ai-edit/apply'
import { modelFor } from '@/lib/ai-edit/models'
import { addableBlocks } from '@/lib/ai-edit/ops'
import { propose, type Proposal } from '@/lib/ai-edit/propose'
import { aiSettings, aiSetup, costUsd, limitProblem, monthStart } from '@/lib/ai-edit/usage'
import { AI, isLocale, SINGLE_SITE, SITE_CONFIG } from '@/lib/sites'
import { validateTheme } from '@/lib/theme'
import { appearanceBody } from '@/lib/visual-editor/style'
import { buildEditorConfig, translateEditorConfig } from '@/lib/visual-editor/schema'
import type { User } from '@/payload-types'
import { tr, type AdminLanguage, type Translate } from '@/lib/admin-i18n'

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status })
/** Errors in Payload's shape, so the editor's api.ts shows the message (and the reasons, if any). */
const fail = (status: number, message: string, reasons: string[] = []) =>
  reply(status, { errors: [{ message, data: { errors: reasons.map((r) => ({ message: r })) } }] })

const cfg = buildEditorConfig(pageBlocks)
const addable = addableBlocks(cfg)
// Block and field labels in each admin language: the model sees them, and the change list names them.
const CFG: Record<AdminLanguage, typeof cfg> = { nb: cfg, en: translateEditorConfig(cfg, (nb: string) => tr(nb, 'en')) }
// site/theme.json itself, not src/lib/site-theme.ts: that loads the Payload config, which loads this file.
const BASE_THEME = validateTheme(themeJson)

/**
 * POST /api/pages/:id/ai-edit with { request, locale }: «Beskriv endringen». The model proposes ops
 * (src/lib/ai-edit/), the kit checks them, and the result is saved as a draft with the user's own
 * access, never published. The change log marks the save «via AI». Every request is logged in
 * `ai-requests`, which the rate limit and the monthly cost cap count.
 */
export const aiEditEndpoint: Endpoint = {
  path: '/:id/ai-edit',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const language: AdminLanguage = req.i18n?.language === 'en' ? 'en' : 'nb'
    const say: Translate = (nb, vars) => tr(nb, language, vars)
    const user = req.user as User | null
    if (!user) return fail(401, say('Logg inn for å fortsette.'))
    const settings = aiSettings(AI)
    const setup = aiSetup()
    if (!settings.enabled || !setup) return fail(404, say('AI-forslag er ikke slått på for dette nettstedet.'))
    if (!canEditContent(user)) return fail(403, say('Rollen din kan ikke endre sider.'))
    await addDataAndFileToRequest(req)
    const { request, locale } = (req.data ?? {}) as { request?: unknown; locale?: unknown }
    const id = Number(req.routeParams?.id)
    if (!Number.isInteger(id) || !isLocale(locale) || typeof request !== 'string') return fail(400, say('Mangler side, språk eller beskrivelse.'))

    // The page as this user may see it; the save below checks that they may change it.
    const page = await req.payload.findByID({ collection: 'pages', id, draft: true, depth: 0, locale, overrideAccess: false, req }).catch(() => null)
    if (!page || !belongsToSite(user, page.site, SINGLE_SITE)) return fail(404, say('Fant ikke siden.'))
    const site = String(page.site ?? '')

    const now = new Date()
    const lastHour = await req.payload.count({
      collection: 'ai-requests',
      where: { and: [{ user: { equals: user.id } }, { createdAt: { greater_than: new Date(now.getTime() - 3_600_000).toISOString() } }] },
      overrideAccess: true,
      req,
    })
    const month = await req.payload.find({
      collection: 'ai-requests',
      where: { and: [{ site: { equals: site } }, { createdAt: { greater_than_equal: monthStart(now).toISOString() } }] },
      pagination: false,
      depth: 0,
      select: { costUsd: true },
      overrideAccess: true,
      req,
    })
    const spent = month.docs.reduce((sum, d) => sum + (d.costUsd ?? 0), 0)
    const wait = limitProblem(settings, { lastHourByUser: lastHour.totalDocs, spentThisMonthUsd: spent })
    if (wait) return fail(429, say(wait))

    const canStyle = canChangeAppearance(user, SINGLE_SITE)
    const appearance = canStyle ? appearanceBody((await req.payload.findGlobal({ slug: 'appearance', draft: true, depth: 0, overrideAccess: true, req })) as unknown as Record<string, unknown>) : null

    let result: Proposal
    try {
      result = await propose({
        model: modelFor(setup),
        cfg: CFG[language],
        language,
        layout: (page.layout ?? []) as Block[],
        request,
        locale,
        localeLabel: SITE_CONFIG.locales[locale].label,
        canStyle,
        appearance,
        baseTheme: BASE_THEME,
        addable,
      })
    } catch (e) {
      await log(req, { user, site, id, locale, request, setup, outcome: 'failed', summary: (e as Error).message })
      return fail(502, say((e as Error).message || 'AI-tjenesten svarte ikke.'))
    }

    // A request stopped before the model was asked (empty, too long) is not logged.
    if (!result.ok && !result.usage) return fail(400, result.error)
    const base = { user, site, id, locale, request, setup, usage: result.usage }
    if (!result.ok) {
      await log(req, { ...base, outcome: 'refused', summary: [result.summary, ...(result.errors ?? [])].filter(Boolean).join(' ') })
      return fail(422, result.error, result.errors)
    }
    const { applied, summary } = result
    if (!applied.changes.length) {
      await log(req, { ...base, outcome: 'nothing', summary })
      return reply(200, { ok: true, summary, changes: [], pageChanged: false, styleBefore: null })
    }

    const pageChanged = applied.changes.some((c) => c.kind !== 'style')
    try {
      // Drafts only, with the user's own access; `via: 'ai'` marks the change log row.
      if (pageChanged)
        await req.payload.update({ collection: 'pages', id, locale, data: { layout: applied.layout as never }, draft: true, depth: 0, overrideAccess: false, context: { via: 'ai' }, req })
      if (applied.appearance)
        await req.payload.updateGlobal({ slug: 'appearance', data: applied.appearance as never, draft: true, depth: 0, overrideAccess: false, context: { via: 'ai' }, req })
    } catch (e) {
      await log(req, { ...base, outcome: 'failed', summary: (e as Error).message })
      return fail(422, say('Forslaget kunne ikke lagres: {reason}', { reason: say((e as Error).message) }))
    }
    await log(req, { ...base, outcome: 'applied', summary, changes: applied.changes })
    return reply(200, { ok: true, summary, changes: applied.changes, pageChanged, styleBefore: applied.appearance ? appearance : null })
  },
}

type LogRow = {
  user: User
  site: string
  id: number
  locale: string
  request: string
  setup: NonNullable<ReturnType<typeof aiSetup>>
  outcome: 'applied' | 'nothing' | 'refused' | 'failed'
  summary?: string
  changes?: Applied['changes']
  usage?: Proposal['usage']
}

async function log(req: PayloadRequest, r: LogRow) {
  await req.payload.create({
    collection: 'ai-requests',
    data: {
      user: r.user.id,
      actor: r.user.email,
      site: r.site,
      page: r.id,
      locale: r.locale,
      request: r.request.slice(0, 2000),
      outcome: r.outcome,
      summary: r.summary?.slice(0, 2000),
      changes: r.changes ?? null,
      model: `${r.setup.provider}:${r.setup.model}`,
      inputTokens: r.usage ? r.usage.inputTokens + r.usage.cacheReadTokens + r.usage.cacheWriteTokens : 0,
      outputTokens: r.usage?.outputTokens ?? 0,
      costUsd: r.usage ? costUsd(r.setup, r.usage) : 0,
    },
    overrideAccess: true,
    req,
  })
}
