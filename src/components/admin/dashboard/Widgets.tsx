import { getTranslation } from '@payloadcms/translations'
import { unstable_cache } from 'next/cache'
import type { CollectionSlug, Payload, PayloadRequest, Where, WidgetServerProps } from 'payload'
import type { ReactNode } from 'react'

import { canReview } from '@/access/siteAccess'
import { tr, type Vars } from '@/lib/admin-i18n'
import { hiddenInSimpleMode } from '@/lib/admin-nav'
import { checkHref, HEALTH_CHECKS, LINK_COLLECTIONS, type HealthCheck, type LinkTargets } from '@/lib/content-health'
import { isWorkflowState, REVIEWED_COLLECTIONS, WORKFLOW_LABELS } from '@/lib/editorial/workflow'
import { checklist, type ChecklistInput } from '@/lib/move/checklist'
import { CONTENT_HEALTH_TAG } from '@/lib/revalidate'
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/sites'
import type { User } from '@/payload-types'

import s from './dashboard.module.css'

/**
 * The widgets of the admin's dashboard (src/lib/admin-dashboard.ts): the editor's work first —
 * shortcuts, what waits for approval, what is not published, new submissions, content checks and,
 * for admins, the latest changes. Each query runs with the user's own access.
 */
type Doc = { id: number | string; title?: string | null; updatedAt: string; workflow?: string | null }
// No href: the target is hidden from this user (in «Enkel»), so the title is not a link.
type Item = { href?: string; title: string; meta: string }

const DAY = 86_400_000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString()

function textFor(req: PayloadRequest) {
  const language = req.i18n?.language
  return { language, t: (nb: string, vars?: Vars) => tr(nb, language, vars) }
}

/** «for 3 timer siden» / «3 hours ago». */
function ago(date: string, language: string | undefined): string {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat(language === 'en' ? 'en' : 'nb', { numeric: 'auto' })
  const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3600], ['minute', 60]]
  for (const [unit, size] of units) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  return rtf.format(0, 'second')
}

const adminOf = (req: PayloadRequest) => req.payload.config.routes.admin
/** Localized fields (title, meta.description) need a locale; the dashboard request may have none. */
const localeOf = (req: PayloadRequest) => (isLocale(req.locale) ? req.locale : DEFAULT_LOCALE)
const labelOf = (req: PayloadRequest, slug: CollectionSlug) => getTranslation(req.payload.collections[slug].config.labels.singular, req.i18n)
/** Pages open in the visual editor; the rest in their form. */
const editHref = (req: PayloadRequest, slug: CollectionSlug, id: number | string) =>
  slug === 'pages' ? `${adminOf(req)}/visual/pages/${id}` : `${adminOf(req)}/collections/${slug}/${id}`

/** The newest documents matching `where` across collections, drafts included. */
async function latest(req: PayloadRequest, collections: CollectionSlug[], where: Where, limit: number) {
  const found = await Promise.all(
    collections.map(async (collection) => {
      const { docs } = await req.payload.find({ collection, where, locale: localeOf(req), draft: true, depth: 0, limit, sort: '-updatedAt', overrideAccess: false, user: req.user, req })
      return (docs as unknown as Doc[]).map((doc) => ({ collection, doc }))
    }),
  )
  return found.flat().sort((a, b) => b.doc.updatedAt.localeCompare(a.doc.updatedAt)).slice(0, limit)
}

function Card({ title, sub, children, footer }: { title: string; sub?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className={s.card}>
      <div>
        <h2 className={s.title}>{title}</h2>
        {sub && <p className={s.sub}>{sub}</p>}
      </div>
      {children}
      {footer && <p className={s.footer}>{footer}</p>}
    </section>
  )
}

function Items({ items, empty }: { items: Item[]; empty: string }) {
  if (!items.length) return <p className={s.empty}>{empty}</p>
  return (
    <ul className={s.list}>
      {items.map((i, n) => (
        // A page can be listed twice (two content checks), so its address alone is not a unique key.
        <li key={`${i.href ?? i.title}:${n}`}>
          {i.href ? (
            <a href={i.href} className={s.link}>
              {i.title}
            </a>
          ) : (
            <span>{i.title}</span>
          )}
          <span className={s.meta}>{i.meta}</span>
        </li>
      ))}
    </ul>
  )
}

export async function QuickActions({ req, permissions }: WidgetServerProps) {
  const { t } = textFor(req)
  const admin = adminOf(req)
  const can = (slug: CollectionSlug) => Boolean(permissions?.collections?.[slug]?.create)
  const home = can('pages')
    ? (await req.payload.find({ collection: 'pages', where: { isHome: { equals: true } }, locale: localeOf(req), depth: 0, limit: 1, overrideAccess: false, user: req.user, req })).docs[0]
    : undefined
  const actions = [
    can('pages') && { href: `${admin}/new-page`, label: t('Ny side'), primary: true },
    can('articles') && { href: `${admin}/collections/articles/create`, label: t('Ny artikkel') },
    can('media') && { href: `${admin}/collections/media/create`, label: t('Last opp bilde eller video') },
    home && { href: `${admin}/visual/pages/${home.id}`, label: t('Rediger forsiden') },
    { href: '/', label: t('Se nettstedet'), external: true },
  ].filter(Boolean) as { href: string; label: string; primary?: boolean; external?: boolean }[]
  return (
    <Card title={t('Snarveier')}>
      <div className={s.actions}>
        {actions.map((a) => (
          <a key={a.href} href={a.href} className={a.primary ? `${s.action} ${s.primary}` : s.action} {...(a.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
            {a.label}
          </a>
        ))}
      </div>
    </Card>
  )
}

export async function ReviewWidget({ req, user }: WidgetServerProps) {
  const { t, language } = textFor(req)
  const reviewer = canReview(user as User)
  const where: Where = reviewer
    ? { workflow: { equals: 'in-review' } }
    : { and: [{ submittedBy: { equals: user?.id } }, { workflow: { in: ['in-review', 'changes-requested'] } }] }
  const found = await latest(req, [...REVIEWED_COLLECTIONS], where, 6)
  const items = found.map(({ collection, doc }) => ({
    href: editHref(req, collection, doc.id),
    title: doc.title || t('Uten tittel'),
    meta: [labelOf(req, collection), isWorkflowState(doc.workflow) ? t(WORKFLOW_LABELS[doc.workflow]) : '', ago(doc.updatedAt, language)].filter(Boolean).join(' · '),
  }))
  return (
    <Card title={reviewer ? t('Venter på godkjenning') : t('Sendt til godkjenning')}>
      <Items items={items} empty={reviewer ? t('Ingenting venter på deg.') : t('Du har ikke sendt noe til godkjenning.')} />
    </Card>
  )
}

export async function DraftsWidget({ req }: WidgetServerProps) {
  const { t, language } = textFor(req)
  const found = await latest(req, [...REVIEWED_COLLECTIONS], { _status: { equals: 'draft' } }, 6)
  const items = found.map(({ collection, doc }) => ({
    href: editHref(req, collection, doc.id),
    title: doc.title || t('Uten tittel'),
    meta: `${labelOf(req, collection)} · ${t('endret {when}', { when: ago(doc.updatedAt, language) })}`,
  }))
  return (
    <Card title={t('Ikke publisert')} sub={t('Utkast og endringer som besøkende ikke ser ennå.')}>
      <Items items={items} empty={t('Alt er publisert.')} />
    </Card>
  )
}

export async function SubmissionsWidget({ req, permissions }: WidgetServerProps) {
  const { t, language } = textFor(req)
  const slug = 'form-submissions' as CollectionSlug
  if (!permissions?.collections?.[slug]?.read) return <Card title={t('Nye innsendinger')}>{t('Du har ikke tilgang til innsendinger.')}</Card>
  const since = daysAgo(7)
  const { docs, totalDocs } = await req.payload.find({ collection: slug, where: { createdAt: { greater_than: since } }, sort: '-createdAt', limit: 5, depth: 1, overrideAccess: false, user: req.user, req })
  const items = (docs as unknown as { id: number; createdAt: string; form?: { title?: string } | number | null }[]).map((d) => ({
    href: `${adminOf(req)}/collections/${slug}/${d.id}`,
    title: (typeof d.form === 'object' && d.form?.title) || t('Skjema'),
    meta: ago(d.createdAt, language),
  }))
  return (
    <Card
      title={t('Nye innsendinger')}
      sub={t('{n} de siste 7 dagene', { n: totalDocs })}
      footer={<a href={`${adminOf(req)}/collections/${slug}`}>{t('Alle innsendinger')}</a>}
    >
      <Items items={items} empty={t('Ingen nye innsendinger.')} />
    </Card>
  )
}

/**
 * What an internal link may point to: the published pages and articles and the documents. Only ids,
 * read past access rules so a link is not reported broken because the editor cannot open its target.
 */
async function linkTargets(payload: Payload): Promise<LinkTargets> {
  const ids = async (collection: (typeof LINK_COLLECTIONS)[number]) => {
    const where: Where | undefined = collection === 'documents' ? undefined : { _status: { equals: 'published' } }
    const { docs } = await payload.find({ collection, where, select: { updatedAt: true }, depth: 0, pagination: false, overrideAccess: true })
    return new Set(docs.map((d) => d.id as number))
  }
  const [pages, articles, documents] = await Promise.all(LINK_COLLECTIONS.map(ids))
  return { pages, articles, documents }
}

type BrokenLinks = Record<string, (number | string)[]>

/**
 * The ids each link check finds, read past access. It reads every page's blocks, every article's text
 * and the settings, which took about a second of server time on each dashboard view and held up the
 * other widgets, so the answer is cached until a document changes (CONTENT_HEALTH_TAG).
 */
const brokenLinks = (payload: Payload, locale: Locale): Promise<BrokenLinks> =>
  unstable_cache(
    async () => {
      const targets = await linkTargets(payload)
      const found = await Promise.all(
        HEALTH_CHECKS.filter((c) => c.links).map(async (check) => {
          const { docs } = await payload.find({ collection: check.collection, where: check.where, select: check.select, locale, depth: 0, pagination: false, overrideAccess: true })
          const ids = (docs as unknown as Record<string, unknown>[]).filter((d) => check.missing!(d, targets)).map((d) => d.id as number | string)
          return [check.id, ids] as const
        }),
      )
      return Object.fromEntries(found)
    },
    ['content-health-links', locale],
    { tags: [CONTENT_HEALTH_TAG] },
  )()

/** How many documents a check finds, and the admin list of them. */
async function runCheck(req: PayloadRequest, check: HealthCheck, links: () => Promise<BrokenLinks>) {
  const base = { collection: check.collection, locale: localeOf(req), overrideAccess: false, user: req.user, req } as const
  if (check.links) {
    // Of what the check found, what this user may open.
    const ids = (await links())[check.id] ?? []
    const n = ids.length ? (await req.payload.count({ ...base, where: { id: { in: ids } } })).totalDocs : 0
    return { check, n, href: checkHref(adminOf(req), check, ids) }
  }
  if (!check.missing) {
    const { totalDocs } = await req.payload.count({ ...base, where: check.where })
    return { check, n: totalDocs, href: checkHref(adminOf(req), check) }
  }
  const { docs } = await req.payload.find({ ...base, where: check.where, select: check.select, depth: 0, pagination: false })
  const ids = (docs as unknown as Record<string, unknown>[]).filter((d) => check.missing!(d)).map((d) => d.id as number | string)
  return { check, n: ids.length, href: checkHref(adminOf(req), check, ids) }
}

export async function HealthWidget({ req, permissions }: WidgetServerProps) {
  const { t } = textFor(req)
  const checks = HEALTH_CHECKS.filter((c) => permissions?.collections?.[c.collection]?.read)
  let read: Promise<BrokenLinks> | undefined
  const links = () => (read ??= brokenLinks(req.payload, localeOf(req)))
  const counted = await Promise.all(checks.map((check) => runCheck(req, check, links)))
  const open = counted.filter((c) => c.n > 0)
  return (
    <Card title={t('Innholdssjekk')} sub={t('Det som mangler for søkemotorer og universell utforming.')}>
      {open.length ? (
        <ul className={s.list}>
          {open.map(({ check, n, href }) => (
            <li key={check.id} className={s.row}>
              <a href={href} className={s.link}>
                {t(check.label)}
              </a>
              <span className={s.count}>{n}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.empty}>{t('Ingen funn. Alt ser bra ut.')}</p>
      )}
    </Card>
  )
}

export async function ChangesWidget({ req, permissions }: WidgetServerProps) {
  const { t, language } = textFor(req)
  const slug = 'content-audit-log' as CollectionSlug
  if (!permissions?.collections?.[slug]?.read) return <Card title={t('Siste endringer')}>{t('Bare for administratorer.')}</Card>
  const operations: Record<string, string> = { create: t('Opprettet'), update: t('Endret'), publish: t('Publisert'), unpublish: t('Avpublisert'), delete: t('Slettet') }
  const { docs } = await req.payload.find({ collection: slug, sort: '-createdAt', limit: 6, depth: 0, overrideAccess: false, user: req.user, req })
  // «Enkel» hides the change log and some collections; their links would lead back to the dashboard.
  const opens = (collection: string) => !hiddenInSimpleMode({ user: req.user }, collection)
  const items = (docs as unknown as { id: number; createdAt: string; actor?: string; operation?: string; docTitle?: string; collection: string; docId: string }[]).map((d) => ({
    href: d.operation === 'delete' ? (opens(slug) ? `${adminOf(req)}/collections/${slug}/${d.id}` : undefined) : opens(d.collection) ? `${adminOf(req)}/collections/${d.collection}/${d.docId}` : undefined,
    title: d.docTitle || t('Uten tittel'),
    meta: [d.operation ? (operations[d.operation] ?? d.operation) : '', d.actor, ago(d.createdAt, language)].filter(Boolean).join(' · '),
  }))
  return (
    <Card title={t('Siste endringer')} footer={opens(slug) ? <a href={`${adminOf(req)}/collections/${slug}`}>{t('Hele endringsloggen')}</a> : undefined}>
      <Items items={items} empty={t('Ingen endringer ennå.')} />
    </Card>
  )
}

/** «Flytteliste»: how much of the move is left, and the next step. For those who may read it (admins, publishers). */
export async function MoveWidget({ req }: WidgetServerProps) {
  // «Enkel» hides the move checklist, so the widget would link to a page the user cannot open.
  if (hiddenInSimpleMode({ user: req.user }, 'move-checklist')) return null
  const { t } = textFor(req)
  const doc = (await req.payload.findGlobal({ slug: 'move-checklist', depth: 0, overrideAccess: false, user: req.user, req }).catch(() => null)) as
    | ({ targets?: ChecklistInput['targets'] | null; done?: ChecklistInput['done'] | null; baseline?: ChecklistInput['baseline']; lastCheck?: Pick<ChecklistInput, 'report' | 'targetAddresses' | 'https'> | null } & Record<string, unknown>)
    | null
  if (!doc) return null
  const items = checklist({ report: doc.lastCheck?.report ?? null, baseline: doc.baseline ?? null, targets: doc.targets ?? [], targetAddresses: doc.lastCheck?.targetAddresses ?? [], https: doc.lastCheck?.https, done: doc.done ?? {} })
  const open = items.filter((i) => i.status === 'todo' || i.status === 'warn')
  const href = `${adminOf(req)}/globals/move-checklist`
  return (
    <Card title={t('Flytteliste')} sub={t('Det som må gjøres før og etter at domenet flytter til Hosait.')} footer={<a href={href} className={s.link}>{t('Åpne flyttelisten')}</a>}>
      {open.length ? (
        <p className={s.empty}>
          {t('{open} av {total} punkter gjenstår. Neste: {next}', { open: open.length, total: items.length, next: t(open[0].text) })}
        </p>
      ) : (
        <p className={s.empty}>{t('Alt på flyttelisten er gjort.')}</p>
      )}
    </Card>
  )
}
