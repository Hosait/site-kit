import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { cache, type ReactNode } from 'react'

import { hasAnalyticsAccess } from '@/collections/Analytics'
import {
  behaviour,
  consentStats,
  conversions,
  kpis,
  overview,
  parseFilters,
  PERIODS,
  downloads,
  shiftMonth,
  sources,
  type Filters,
} from '@/lib/analytics/reports'
import { monthlyHistory } from '@/lib/analytics/aggregate'
import { analyticsSettings } from '@/lib/analytics/ingest'
import { tr, type AdminLanguage, type Translate } from '@/lib/admin-i18n'
import { LOCALE_CONFIG, SITE_CONFIG, SITE_KEYS, SITES } from '@/lib/sites'
import { Donut, MonthlyChart, PrintButton, TrendChart } from './Charts'
import styles from './analytics.module.css'

/**
 * Besøksanalyse i admin (/admin/analytics). Faner via ?tab=, filtre via ?days=&site=&locale=.
 * Bare for administratorer og brukere med «Tilgang til besøksanalyse».
 */
export const TABS = [
  { key: 'overview', label: 'Oversikt' },
  { key: 'sources', label: 'Besøkende og trafikkilder' },
  { key: 'behaviour', label: 'Sider og brukeratferd' },
  { key: 'conversions', label: 'Konverteringer' },
  { key: 'reports', label: 'Rapporter' },
  { key: 'settings', label: 'Innstillinger og cookies' },
] as const
type TabKey = (typeof TABS)[number]['key']

const CHANNEL: Record<string, string> = {
  direct: 'Direkte',
  search: 'Søkemotorer',
  social: 'Sosiale medier',
  referral: 'Henvisninger',
  campaign: 'Kampanjer (UTM)',
  email: 'E-post',
}
const DEVICE: Record<string, string> = { mobile: 'Mobil', tablet: 'Nettbrett', desktop: 'PC' }
const CONVERSION: Record<string, string> = {
  download: 'Nedlastinger',
  email: 'Klikk på e-post',
  phone: 'Klikk på telefon',
  form: 'Skjema sendt',
}
const CONSENT_ACTION: Record<string, string> = {
  accept_all: 'Godtok alle',
  reject_optional: 'Avviste valgfrie',
  custom: 'Tilpasset',
  withdraw: 'Trakk tilbake',
}
const PERIOD_LABEL: Record<number, string> = { 1: 'I dag', 7: 'Siste 7 dager', 30: 'Siste 30 dager', 90: 'Siste 90 dager', 365: 'Siste 365 dager' }

// The admin language of the request being rendered (React's cache lasts one request); AnalyticsView sets it.
const request = cache((): { language: AdminLanguage } => ({ language: 'nb' }))
const t: Translate = (nb, vars) => tr(nb, request().language, vars)
const INTL: Record<AdminLanguage, string> = { nb: 'nb-NO', en: 'en-GB' }
const NUMBER = { nb: new Intl.NumberFormat(INTL.nb), en: new Intl.NumberFormat(INTL.en) }
const PERCENT = { nb: new Intl.NumberFormat(INTL.nb, { style: 'percent', maximumFractionDigits: 1 }), en: new Intl.NumberFormat(INTL.en, { style: 'percent', maximumFractionDigits: 1 }) }

const localeLabel = (l: string) => t(l in LOCALE_CONFIG ? LOCALE_CONFIG[l as keyof typeof LOCALE_CONFIG].label : l)
const fmt = (v: number) => NUMBER[request().language].format(v)
const pct = (v: number) => PERCENT[request().language].format(v)
const dur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`)
const regionNames: Partial<Record<AdminLanguage, Intl.DisplayNames>> = {}
const countryName = (code: string) => {
  if (!/^[A-Z]{2}$/.test(code)) return code === '–' ? t('Ukjent') : code
  const language = request().language
  try {
    regionNames[language] ??= new Intl.DisplayNames([language], { type: 'region' })
    return regionNames[language].of(code) ?? code
  } catch {
    return code
  }
}
const siteName = (k: string) => (k in SITES ? SITES[k as keyof typeof SITES].name : k)

export async function AnalyticsView({ initPageResult, params, searchParams, viewActions }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  request().language = req.i18n.language === 'en' ? 'en' : 'nb'
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Fanalytics')
  const sp = (searchParams ?? {}) as Record<string, string | string[] | undefined>
  const tabParam = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab
  const tab: TabKey = TABS.some((x) => x.key === tabParam) ? (tabParam as TabKey) : 'overview'
  const filters = parseFilters(sp)

  const template = (children: ReactNode) => (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user ?? undefined}
      viewActions={viewActions}
      visibleEntities={visibleEntities}
    >
      <Gutter className={styles.page}>{children}</Gutter>
    </DefaultTemplate>
  )

  if (!hasAnalyticsAccess(req.user)) {
    return template(
      <>
        <h1>{t('Besøksanalyse')}</h1>
        <p>{t('Du har ikke tilgang. En administrator kan gi tilgang under Brukere.')}</p>
      </>,
    )
  }

  const qs = (over: Record<string, string | number | null>) => {
    const p = new URLSearchParams()
    const all = { tab, days: filters.days, site: filters.site, locale: filters.locale, ...over }
    for (const [k, v] of Object.entries(all)) if (v !== null && v !== undefined && !(k === 'tab' && v === 'overview')) p.set(k, String(v))
    return `/admin/analytics?${p}`
  }

  return template(
    <>
      <div className={styles.header}>
        <div>
          <h1>{t('Besøksanalyse')}</h1>
          <p className={styles.muted}>
            {tab === 'reports' ? t('Rapporter') : t(PERIOD_LABEL[filters.days])} · {filters.site ? SITES[filters.site].name : t('Alle nettsteder')}
            {filters.locale ? ` · ${localeLabel(filters.locale)}` : ''}
          </p>
        </div>
      </div>

      <nav aria-label={t('Besøksanalyse')} className={styles.tabs}>
        {TABS.map((x) => (
          <a key={x.key} href={qs({ tab: x.key })} className={styles.tab} aria-current={x.key === tab ? 'page' : undefined}>
            {t(x.label)}
          </a>
        ))}
      </nav>

      {tab !== 'settings' && tab !== 'reports' && <FilterForm tab={tab} filters={filters} />}

      {tab === 'overview' && <Overview filters={filters} req={req} />}
      {tab === 'sources' && <Sources filters={filters} req={req} />}
      {tab === 'behaviour' && <Behaviour filters={filters} req={req} />}
      {tab === 'conversions' && <Conversions filters={filters} req={req} />}
      {tab === 'reports' && <Reports filters={filters} req={req} />}
      {tab === 'settings' && <Settings filters={filters} req={req} />}
    </>,
  )
}

type TabProps = { filters: Filters; req: AdminViewServerProps['initPageResult']['req'] }

function FilterForm({ tab, filters }: { tab: TabKey; filters: Filters }) {
  return (
    <form method="get" action="/admin/analytics" className={styles.filters}>
      <input type="hidden" name="tab" value={tab} />
      <label>
        {t('Periode')}
        <select name="days" defaultValue={String(filters.days)}>
          {PERIODS.map((d) => (
            <option key={d} value={d}>
              {t(PERIOD_LABEL[d])}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Nettsted')}
        <select name="site" defaultValue={filters.site ?? ''}>
          <option value="">{t('Alle nettsteder')}</option>
          {SITE_KEYS.map((k) => (
            <option key={k} value={k}>
              {SITES[k].name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Språk')}
        <select name="locale" defaultValue={filters.locale ?? ''}>
          <option value="">{t('Alle språk')}</option>
          <option value="no">{t('Norsk')}</option>
          <option value="en">{t('Engelsk')}</option>
        </select>
      </label>
      <button type="submit" className="btn btn--style-secondary btn--size-medium" style={{ margin: 0 }}>
        {t('Vis')}
      </button>
    </form>
  )
}

function Kpi({ label, value, current, previous, invert }: { label: string; value: string; current?: number; previous?: number; invert?: boolean }) {
  let delta: ReactNode = null
  if (current !== undefined && previous !== undefined && previous > 0) {
    const change = (current - previous) / previous
    const good = invert ? change < 0 : change > 0
    delta = (
      <div className={`${styles.delta} ${change === 0 ? styles.muted : good ? styles.up : styles.down}`}>
        {change > 0 ? '▲' : change < 0 ? '▼' : '–'} {t('{change} mot forrige periode', { change: pct(Math.abs(change)) })}
      </div>
    )
  }
  return (
    <div className={styles.card}>
      <div className={styles.kpiLabel}>{label}</div>
      <div className={styles.kpiValue}>{value}</div>
      {delta}
    </div>
  )
}

/** Tabell med valgfri stolpe bak første tallkolonne. */
function Table({
  head,
  rows,
  barCol,
  empty = t('Ingen data i perioden.'),
}: {
  head: { label: string; num?: boolean }[]
  rows: ReactNode[][]
  barCol?: number
  empty?: string
}) {
  if (!rows.length) return <p className={styles.muted}>{empty}</p>
  const max = barCol !== undefined ? Math.max(...rows.map((r) => Number(String(r[barCol]).replace(/\D/g, '')) || 0), 1) : 1
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className={h.num ? styles.num : undefined} scope="col">
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const w = barCol !== undefined ? `${Math.round(((Number(String(r[barCol]).replace(/\D/g, '')) || 0) / max) * 100)}%` : undefined
            return (
              <tr key={i}>
                {r.map((c, j) => (
                  <td
                    key={j}
                    className={[head[j]?.num ? styles.num : '', j === 0 && w ? styles.bar : '', j === 0 ? styles.path : ''].join(' ')}
                    style={j === 0 && w ? ({ '--w': w } as React.CSSProperties) : undefined}
                  >
                    <span>{c}</span>
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Card({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return (
    <section className={`${styles.card} ${styles.section}`}>
      <h2>{title}</h2>
      {children}
      {note && <p className={styles.note}>{note}</p>}
    </section>
  )
}

async function Overview({ filters, req }: TabProps) {
  const [o, history] = await Promise.all([overview(req.payload, filters), monthlyHistory(req.payload, filters)])
  const c = o.current
  const p = o.previous
  const returning = Math.max(0, c.consentedVisitors - c.newVisitors)
  return (
    <>
      <div className={styles.kpis}>
        <Kpi label={t('Akkurat nå (5 min)')} value={fmt(o.liveVisitors)} />
        <Kpi label={t('Besøkende i dag')} value={fmt(o.todayVisitors)} />
        <Kpi label={t('Besøkende')} value={fmt(c.visitors)} current={c.visitors} previous={p.visitors} />
        <Kpi label={t('Besøk (økter)')} value={fmt(c.sessions)} current={c.sessions} previous={p.sessions} />
        <Kpi label={t('Sidevisninger')} value={fmt(c.pageviews)} current={c.pageviews} previous={p.pageviews} />
        <Kpi label={t('Gj.snittlig besøkstid')} value={dur(c.avgSessionSeconds)} current={c.avgSessionSeconds} previous={p.avgSessionSeconds} />
        <Kpi label={t('Fluktfrekvens')} value={pct(c.bounceRate)} current={c.bounceRate} previous={p.bounceRate} invert />
        <Kpi label={t('Konverteringer')} value={fmt(c.conversions)} current={c.conversions} previous={p.conversions} />
      </div>
      <Card title={t('Trafikkutvikling')}>
        <TrendChart data={o.trend} />
      </Card>
      {history.length > 1 && (
        <Card title={t('Utvikling per måned')} note={t('Fra daglige summer, som beholdes i 25 måneder. Inneværende dag er ikke med.')}>
          <MonthlyChart data={history} />
        </Card>
      )}
      <div className={styles.grid2}>
        <Card title={t('Enheter (besøk)')}>
          <Donut label={t('Besøk per enhetstype')} data={o.devices.map((d) => ({ key: d.key, label: t(DEVICE[d.key] ?? d.key), value: d.value }))} />
        </Card>
        <Card
          title={t('Nye og tilbakevendende')}
          note={t('Kan bare måles for besøkende som har godtatt statistikk-informasjonskapselen. Uten samtykke kjennes ingen igjen fra dag til dag.')}
        >
          <Table
            head={[{ label: t('Blant dem som har samtykket') }, { label: t('Besøkende'), num: true }]}
            rows={c.consentedVisitors ? [[t('Nye'), fmt(c.newVisitors)], [t('Tilbakevendende'), fmt(returning)]] : []}
            empty={t('Ingen besøkende med samtykke i perioden.')}
          />
        </Card>
      </div>
      <div className={styles.grid2}>
        <Card title={t('Mest besøkte sider')}>
          <Table
            head={[{ label: t('Side') }, { label: t('Nettsted') }, { label: t('Visninger'), num: true }]}
            rows={o.pages.map((r) => [r.path, siteName(r.site), fmt(r.views)])}
            barCol={2}
          />
        </Card>
        <Card title={t('Land (besøk)')} note={t('Bare land registreres; IP-adresser lagres aldri.')}>
          <Table head={[{ label: t('Land') }, { label: t('Besøk'), num: true }]} rows={o.countries.map((r) => [countryName(r.key), fmt(r.value)])} barCol={1} />
        </Card>
      </div>
    </>
  )
}

async function Sources({ filters, req }: TabProps) {
  const s = await sources(req.payload, filters)
  const total = s.channels.reduce((a, b) => a + b.sessions, 0) || 1
  const byChannel = (ch: string) => s.referrers.filter((r) => r.channel === ch)
  return (
    <>
      <div className={styles.grid2}>
        <Card title={t('Kanaler')}>
          <Donut label={t('Besøk per kanal')} data={s.channels.map((c) => ({ key: c.key, label: t(CHANNEL[c.key] ?? c.key), value: c.sessions }))} />
        </Card>
        <Card title={t('Besøk og konvertering per kanal')}>
          <Table
            head={[{ label: t('Kanal') }, { label: t('Besøk'), num: true }, { label: t('Andel'), num: true }, { label: t('Med konvertering'), num: true }]}
            rows={s.channels.map((c) => [t(CHANNEL[c.key] ?? c.key), fmt(c.sessions), pct(c.sessions / total), fmt(c.converting)])}
            barCol={1}
          />
        </Card>
      </div>
      <div className={styles.grid2}>
        <Card title={t('Søkemotorer')}>
          <Table head={[{ label: t('Søkemotor') }, { label: t('Besøk'), num: true }]} rows={byChannel('search').map((r) => [r.key, fmt(r.sessions)])} barCol={1} />
        </Card>
        <Card title={t('Sosiale medier')}>
          <Table head={[{ label: t('Nettverk') }, { label: t('Besøk'), num: true }]} rows={byChannel('social').map((r) => [r.key, fmt(r.sessions)])} barCol={1} />
        </Card>
      </div>
      <div className={styles.grid2}>
        <Card title={t('Henvisninger fra andre nettsteder')}>
          <Table head={[{ label: t('Nettsted') }, { label: t('Besøk'), num: true }]} rows={byChannel('referral').map((r) => [r.key, fmt(r.sessions)])} barCol={1} />
        </Card>
        <Card title={t('Kampanjer (UTM)')} note={t('Lenker med utm_source, utm_medium og utm_campaign. Konverteringer = nedlastinger, e-post, telefon og skjema.')}>
          <Table
            head={[{ label: t('Kampanje') }, { label: t('Kilde / medium') }, { label: t('Besøk'), num: true }, { label: t('Konv.'), num: true }]}
            rows={s.campaigns.map((r) => [r.campaign, [r.source, r.medium].filter(Boolean).join(' / '), fmt(r.sessions), fmt(r.conversions)])}
            barCol={2}
          />
        </Card>
      </div>
    </>
  )
}

async function Behaviour({ filters, req }: TabProps) {
  const b = await behaviour(req.payload, filters)
  return (
    <>
      <Card title={t('Sider')}>
        <Table
          head={[{ label: t('Side') }, { label: t('Nettsted') }, { label: t('Visninger'), num: true }, { label: t('Besøkende'), num: true }, { label: t('Tid på siden'), num: true }]}
          rows={b.pages.map((r) => [r.path, siteName(r.site), fmt(r.views), fmt(r.visitors), dur(r.avgSeconds)])}
          barCol={2}
        />
      </Card>
      <div className={styles.grid2}>
        <Card title={t('Inngangssider')}>
          <Table head={[{ label: t('Første side i besøket') }, { label: t('Besøk'), num: true }]} rows={b.entries.map((r) => [r.key, fmt(r.value)])} barCol={1} />
        </Card>
        <Card title={t('Utgangssider')}>
          <Table head={[{ label: t('Siste side i besøket') }, { label: t('Besøk'), num: true }]} rows={b.exits.map((r) => [r.key, fmt(r.value)])} barCol={1} />
        </Card>
      </div>
      <Card title={t('Navigasjon mellom sider')} note={t('Vanligste overganger fra én side til den neste i samme besøk.')}>
        <Table head={[{ label: t('Fra') }, { label: t('Til') }, { label: t('Antall'), num: true }]} rows={b.flows.map((r) => [r.from, r.to, fmt(r.value)])} barCol={2} />
      </Card>
      <div className={styles.grid2}>
        <Card title={t('Klikk på knapper')}>
          <Table head={[{ label: t('Knapp') }, { label: t('Klikk'), num: true }]} rows={b.ctas.map((r) => [r.key, fmt(r.value)])} barCol={1} />
        </Card>
        <Card title={t('Utgående lenker')}>
          <Table head={[{ label: t('Nettsted') }, { label: t('Klikk'), num: true }]} rows={b.outbound.map((r) => [r.key, fmt(r.value)])} barCol={1} />
        </Card>
      </div>
      <div className={styles.grid2}>
        <Card title={t('Søk på nettstedet')}>
          <Table
            head={[{ label: t('Søkeord') }, { label: t('Søk'), num: true }, { label: t('Treff (snitt)'), num: true }]}
            rows={b.searches.map((r) => [r.key, fmt(r.value), fmt(r.hits)])}
            barCol={1}
          />
        </Card>
        <Card title={t('Søk uten treff')} note={t('Det besøkende leter etter, men ikke finner: kandidater for nytt innhold.')}>
          <Table head={[{ label: t('Søkeord') }, { label: t('Søk'), num: true }]} rows={b.emptySearches.map((r) => [r.key, fmt(r.value)])} barCol={1} />
        </Card>
      </div>
    </>
  )
}

async function Conversions({ filters, req }: TabProps) {
  const c = await conversions(req.payload, filters)
  return (
    <>
      <div className={styles.kpis}>
        <Kpi label={t('Besøk med konvertering')} value={fmt(c.converting)} />
        <Kpi label={t('Konverteringsrate')} value={pct(c.sessions ? c.converting / c.sessions : 0)} />
        <Kpi label={t('Skjema sendt (innsendinger)')} value={fmt(c.formSubmissions)} />
      </div>
      <div className={styles.grid2}>
        <Card title={t('Konverteringer per type')}>
          <Table head={[{ label: t('Type') }, { label: t('Antall'), num: true }]} rows={c.byType.map((r) => [t(CONVERSION[r.key] ?? r.key), fmt(r.value)])} barCol={1} />
        </Card>
        <Card title={t('Per kanal')}>
          <Table head={[{ label: t('Kanal') }, { label: t('Antall'), num: true }]} rows={c.byChannel.map((r) => [t(CHANNEL[r.key] ?? r.key), fmt(r.value)])} barCol={1} />
        </Card>
      </div>
      <div className={styles.grid2}>
        <Card title={t('Per land')}>
          <Table head={[{ label: t('Land') }, { label: t('Antall'), num: true }]} rows={c.byCountry.map((r) => [countryName(r.key), fmt(r.value)])} barCol={1} />
        </Card>
      </div>
      <p className={styles.note}>
        {t('Innsendte skjema finnes under')} <Link href="/admin/collections/form-submissions">{`${t('Skjema')} → ${t('Innsendinger')}`}</Link>
        {t(', med siden og produktgruppen de ble sendt fra.')}
      </p>
    </>
  )
}

const REPORTS: { key: string; label: string }[] = [
  { key: 'sider', label: 'Sider' },
  { key: 'kilder', label: 'Kanaler' },
  { key: 'henvisninger', label: 'Søkemotorer, sosiale medier og henvisninger' },
  { key: 'kampanjer', label: 'Kampanjer (UTM)' },
  { key: 'dokumenter', label: 'Nedlastede dokumenter' },
  { key: 'konverteringer', label: 'Konverteringer per type' },
  { key: 'konverteringer-land', label: 'Konverteringer per land' },
  { key: 'sok', label: 'Søkeord' },
  { key: 'maaneder', label: 'Utvikling per måned (25 mnd)' },
]

const osloToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: SITE_CONFIG.timezone })
const monthName = (ym: string) =>
  new Date(`${ym}-15T12:00:00Z`).toLocaleDateString(INTL[request().language], { month: 'long', year: 'numeric', timeZone: 'UTC' })

async function Reports({ filters, req }: TabProps) {
  const current = osloToday().slice(0, 7)
  const months = Array.from({ length: 13 }, (_, i) => shiftMonth(current, -i))
  // Standard: forrige hele måned.
  const month = filters.month ?? shiftMonth(current, -1)
  const q = (report: string) => {
    const p = new URLSearchParams({ report, month })
    if (filters.site) p.set('site', filters.site)
    if (filters.locale) p.set('locale', filters.locale)
    return `/next/analytics/export?${p}`
  }
  return (
    <>
      <form method="get" action="/admin/analytics" className={styles.filters}>
        <input type="hidden" name="tab" value="reports" />
        <label>
          {t('Måned')}
          <select name="month" defaultValue={month}>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthName(m)}
                {m === current ? ` ${t('(så langt)')}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Nettsted')}
          <select name="site" defaultValue={filters.site ?? ''}>
            <option value="">{t('Alle nettsteder')}</option>
            {SITE_KEYS.map((k) => (
              <option key={k} value={k}>
                {SITES[k].name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Språk')}
          <select name="locale" defaultValue={filters.locale ?? ''}>
            <option value="">{t('Alle språk')}</option>
            <option value="no">{t('Norsk')}</option>
            <option value="en">{t('Engelsk')}</option>
          </select>
        </label>
        <button type="submit" className="btn btn--style-secondary btn--size-medium" style={{ margin: 0 }}>
          {t('Vis månedsrapport')}
        </button>
      </form>

      <MonthlyReport filters={{ ...filters, month }} req={req} />

      <div className={styles.noPrint}>
        <Card
          title={t('Last ned som CSV')}
          note={t('Gjelder {month} og filtrene over. Åpnes i Excel (semikolonseparert). Hver eksport logges i revisjonsloggen.', { month: monthName(month) })}
        >
          <div className={styles.links}>
            {REPORTS.map((r) => (
              <a key={r.key} href={q(r.key)} download>
                {t(r.label)}
              </a>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}

const change = (a: number, b: number) => (b > 0 ? `${a >= b ? '+' : '−'}${pct(Math.abs(a - b) / b)}` : '–')

/** Månedsrapport: nøkkeltall mot forrige måned og samme måned i fjor, og de viktigste listene. */
async function MonthlyReport({ filters, req }: TabProps) {
  const p = req.payload
  const month = filters.month!
  const [cur, prev, lastYear, src, beh, docs, conv] = await Promise.all([
    kpis(p, filters),
    kpis(p, filters, 1),
    kpis(p, filters, 12),
    sources(p, filters),
    behaviour(p, filters),
    downloads(p, filters),
    conversions(p, filters),
  ])
  const rows: [string, number, number, number][] = [
    [t('Besøkende'), cur.visitors, prev.visitors, lastYear.visitors],
    [t('Besøk (økter)'), cur.sessions, prev.sessions, lastYear.sessions],
    [t('Sidevisninger'), cur.pageviews, prev.pageviews, lastYear.pageviews],
    [t('Gj.snittlig besøkstid (sekunder)'), cur.avgSessionSeconds, prev.avgSessionSeconds, lastYear.avgSessionSeconds],
    [t('Konverteringer'), cur.conversions, prev.conversions, lastYear.conversions],
  ]
  const totalSessions = src.channels.reduce((a, b) => a + b.sessions, 0) || 1
  return (
    <section>
      <div className={styles.reportHead}>
        <h2>
          {t('Månedsrapport {month}', { month: monthName(month) })} – {filters.site ? SITES[filters.site].name : t('alle nettsteder')}
          {filters.locale ? ` (${localeLabel(filters.locale).toLowerCase()})` : ''}
        </h2>
        <div className={styles.noPrint}>
          <PrintButton />
        </div>
      </div>
      <Card title={t('Nøkkeltall')} note={t('Sammenligning med samme måned i fjor krever data så langt tilbake (rådata lagres i 13 måneder).')}>
        <Table
          head={[
            { label: t('Nøkkeltall') },
            { label: monthName(month), num: true },
            { label: t('Forrige måned'), num: true },
            { label: t('Endring'), num: true },
            { label: t('Samme måned i fjor'), num: true },
            { label: t('Endring'), num: true },
          ]}
          rows={rows.map(([label, a, b, c]) => [label, fmt(a), fmt(b), change(a, b), fmt(c), change(a, c)])}
        />
      </Card>
      <div className={styles.grid2}>
        <Card title={t('Kanaler')}>
          <Table
            head={[{ label: t('Kanal') }, { label: t('Besøk'), num: true }, { label: t('Andel'), num: true }]}
            rows={src.channels.map((c) => [t(CHANNEL[c.key] ?? c.key), fmt(c.sessions), pct(c.sessions / totalSessions)])}
            barCol={1}
          />
        </Card>
        <Card title={t('Konverteringer')}>
          <Table head={[{ label: t('Type') }, { label: t('Antall'), num: true }]} rows={conv.byType.map((r) => [t(CONVERSION[r.key] ?? r.key), fmt(r.value)])} barCol={1} />
        </Card>
      </div>
      <div className={styles.grid2}>
        <Card title={t('Mest besøkte sider')}>
          <Table
            head={[{ label: t('Side') }, { label: t('Nettsted') }, { label: t('Visninger'), num: true }]}
            rows={beh.pages.slice(0, 10).map((r) => [r.path, siteName(r.site), fmt(r.views)])}
            barCol={2}
          />
        </Card>
        <Card title={t('Konverteringer per land')}>
          <Table
            head={[{ label: t('Land') }, { label: t('Antall'), num: true }]}
            rows={conv.byCountry.slice(0, 10).map((r) => [countryName(r.key), fmt(r.value)])}
            barCol={1}
            empty={t('Ingen konverteringer i perioden.')}
          />
        </Card>
      </div>
      <div className={styles.grid2}>
        <Card title={t('Mest nedlastede dokumenter')}>
          <Table head={[{ label: t('Dokument') }, { label: t('Antall'), num: true }]} rows={docs.slice(0, 10).map((r) => [r.key, fmt(r.value)])} barCol={1} />
        </Card>
        <Card title={t('Søk uten treff')}>
          <Table head={[{ label: t('Søkeord') }, { label: t('Søk'), num: true }]} rows={beh.emptySearches.slice(0, 10).map((r) => [r.key, fmt(r.value)])} barCol={1} />
        </Card>
      </div>
    </section>
  )
}

async function Settings({ filters, req }: TabProps) {
  const [settings, consent] = await Promise.all([analyticsSettings(req.payload), consentStats(req.payload, { ...filters, days: 30 })])
  const total = consent.reduce((a, b) => a + b.value, 0)
  return (
    <>
      <div className={styles.grid2}>
        <Card title={t('Innstillinger')}>
          <Table
            head={[{ label: t('Innstilling') }, { label: t('Verdi') }]}
            rows={[
              [t('Enkel statistikk uten samtykke'), settings.basicWithoutConsent ? t('På') : t('Av')],
              [t('Lagringstid for besøksdata'), t('{n} dager', { n: settings.retentionDays })],
              [t('Lagringstid for samtykkelogg'), t('{n} dager', { n: settings.consentLogDays })],
            ]}
          />
          <div className={styles.links} style={{ marginTop: 12 }}>
            <Link href="/admin/globals/analytics-settings">{t('Endre innstillinger')}</Link>
          </div>
        </Card>
        <Card title={t('Samtykker siste 30 dager')} note={t('Fra cookie-banneret. Uten IP-adresser.')}>
          <Table
            head={[{ label: t('Valg') }, { label: t('Antall'), num: true }, { label: t('Andel'), num: true }]}
            rows={consent.map((r) => [t(CONSENT_ACTION[r.key] ?? r.key), fmt(r.value), pct(total ? r.value / total : 0)])}
            barCol={1}
          />
        </Card>
      </div>
      <Card title={t('Logger')}>
        <div className={styles.links}>
          <Link href="/admin/collections/consent-log">{t('Samtykkelogg')}</Link>
          <Link href="/admin/collections/audit-log">{t('Revisjonslogg')}</Link>
          <Link href="/admin/collections/users">{t('Tilganger (Brukere)')}</Link>
        </div>
      </Card>
      <Card title={t('Slik fungerer det')}>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
          <li>{t('Uten samtykke: besøk telles anonymt per døgn (ingen informasjonskapsler, ingen IP-adresser lagres).')}</li>
          <li>{t('Med samtykke til statistikk: en anonym ID gjør det mulig å se tilbakevendende besøkende.')}</li>
          <li>{t('Innloggede redaktører og kjente roboter telles ikke.')}</li>
          <li>{t('Hendelser eldre enn lagringstiden slettes automatisk.')}</li>
        </ul>
      </Card>
    </>
  )
}
