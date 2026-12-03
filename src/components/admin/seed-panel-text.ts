import { norwegian, type Translate } from '@/lib/admin-i18n'

/**
 * What the admin seed panel says about the seed route's answers: the plan import
 * (seed/site-plan.json, in the background) and the older SQL dump (counts at once).
 * `t` gives the editor's language (useAdminText); Norwegian without it.
 */
export type DbBody = {
  ok?: boolean
  error?: string
  counts?: { pages: number; articles: number; media: number }
  started?: boolean
  mode?: string
  alreadyRunning?: boolean
}
export type PlanProgress = {
  running: boolean
  done: number
  total: number
  error?: string
  result?: { media: number; pages: number; articles: number; changes?: { written: number; unchanged: number; deleted: number } }
}

export function dbResultMessage(body: DbBody, t: Translate = norwegian): string {
  if (!body.ok) return t('Feil: {error}', { error: body.error ? t(body.error) : t('ukjent feil') })
  if (body.alreadyRunning) return t('Innholdet legges allerede inn …')
  if (body.mode === 'plan') return t('Legger inn innholdet fra seed/site-plan.json …')
  if (body.counts) return t('Ferdig: {pages} sider, {articles} artikler, {media} bilder registrert. Hent bildene i steg 2.', body.counts)
  return t('Ferdig.')
}

export function planStatusMessage(plan: PlanProgress | null | undefined, t: Translate = norwegian): string | null {
  if (!plan) return null
  if (plan.running) return t('Legger inn innhold: {done} av {total}', { done: plan.done, total: plan.total || '…' })
  if (plan.error) return t('Feil: {error}', { error: t(plan.error) })
  if (plan.result) {
    const c = plan.result.changes
    const changes = c ? t(' ({written} nye eller endret, {unchanged} uendret, {deleted} slettet)', c) : ''
    return t('Ferdig: {pages} sider, {articles} artikler, {media} bilder{changes}.', { ...plan.result, changes })
  }
  return null
}
