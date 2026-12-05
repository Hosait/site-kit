/**
 * The shape of site/config.ts and the checks it must pass. Kept apart from sites.ts so the
 * checks can be tested with any config.
 */
export type LocaleSettings = {
  label: string
  short: string
  hreflang: string
  intl: string
  ogLocale: string
  /** Postgres text search configuration, e.g. 'norwegian', 'english', 'simple'. */
  textSearch: string
  searchSegment: string
  cookiePolicyPath: string
  /** Accept-Language primary tags that mean this locale besides its own code, e.g. ['nb', 'nn']. */
  aliases: readonly string[]
}

export type SiteSettingsInput = {
  name: string
  origin: string
  hosts: readonly string[]
  articleBase: Record<string, string>
}

export type SiteConfigInput = {
  brand: { name: string; legalName: string; orgNumber: string; country: string }
  sites: Record<string, SiteSettingsInput>
  locales: Record<string, LocaleSettings>
  defaultLocale: string
  admin: { language: 'nb' | 'en'; titleSuffix: string }
  email: { fromName: string; fromAddress: string }
  timezone: string
  cookiePrefix: string
  documentTypes: Record<string, Record<string, string>>
  articleKinds: Record<string, Record<string, string>>
  features: { analytics: 'builtin' | 'none'; search: boolean }
  /** Form submissions are deleted after this many days unless a form sets its own; null keeps them. */
  forms: { retentionDays: number | null }
  /** «Beskriv endringen» in the visual editor (src/lib/ai-edit/). Off unless enabled; the model and key are set in env. */
  ai?: { enabled: boolean; monthlyBudgetUsd: number; perUserPerHour: number }
  /** The site MCP at /api/mcp, for the editors' own AI tools with a personal key. Off unless enabled. */
  mcp?: { enabled: boolean }
  /** Move reports from `site-builder learn --send` (src/collections/KitReports.ts). Only Hosait's collector site collects. */
  kitReports?: { collect: boolean }
}

const KEY = /^[a-z][a-z0-9]*$/
const HOST = /^[a-z0-9.-]+$/

/** Every problem with the config, in plain English. Empty means the config is usable. */
export function checkSiteConfig(c: SiteConfigInput, stringLocales: readonly string[]): string[] {
  const problems: string[] = []
  const locales = Object.keys(c.locales)
  const sites = Object.keys(c.sites)
  if (locales.length < 1 || locales.length > 2) problems.push(`locales: use one or two, found ${locales.length}`)
  if (!locales.includes(c.defaultLocale)) problems.push(`defaultLocale "${c.defaultLocale}" is not in locales`)
  for (const l of locales) {
    if (!stringLocales.includes(l)) problems.push(`locale "${l}" has no visitor strings in src/lib/i18n.ts`)
    if (!KEY.test(l)) problems.push(`locale "${l}" must be lowercase letters and digits`)
    // textSearch is written into SQL as a regconfig name.
    if (!/^[a-z_]+$/.test(c.locales[l].textSearch)) problems.push(`locale "${l}": textSearch must be a Postgres config name like 'norwegian'`)
  }
  if (sites.length < 1) problems.push('sites: at least one site is needed')
  for (const key of sites) {
    const s = c.sites[key]
    if (!KEY.test(key)) problems.push(`site key "${key}" must be lowercase letters and digits`)
    if (!/^https:\/\/[a-z0-9.-]+$/.test(s.origin)) problems.push(`site "${key}": origin must be https://host with no path`)
    for (const h of s.hosts) if (!HOST.test(h)) problems.push(`site "${key}": host "${h}" must be lowercase`)
    for (const l of locales) if (!s.articleBase[l]) problems.push(`site "${key}": articleBase has no "${l}"`)
  }
  if (!/^[a-z][a-z0-9-]*$/.test(c.cookiePrefix)) problems.push('cookiePrefix must be lowercase letters, digits and dashes')
  // The time zone is written into SQL (analytics), so only plain IANA names are accepted.
  if (!/^[A-Za-z]+(?:\/[A-Za-z_+-]+)*$/.test(c.timezone)) problems.push('timezone must be an IANA name such as Europe/Oslo')
  for (const [group, values] of [['documentTypes', c.documentTypes], ['articleKinds', c.articleKinds]] as const) {
    for (const [value, labels] of Object.entries(values)) {
      if (!KEY.test(value)) problems.push(`${group}: "${value}" must be lowercase letters and digits`)
      for (const l of locales) if (!labels[l]) problems.push(`${group}.${value}: no label for "${l}"`)
    }
  }
  const days = c.forms?.retentionDays
  if (days !== null && !(Number.isInteger(days) && (days as number) >= 1 && (days as number) <= 3650))
    problems.push('forms.retentionDays must be a whole number of days from 1 to 3650, or null to keep submissions')
  if (c.ai) {
    if (typeof c.ai.enabled !== 'boolean') problems.push('ai.enabled must be true or false')
    if (!(typeof c.ai.monthlyBudgetUsd === 'number' && c.ai.monthlyBudgetUsd >= 0 && c.ai.monthlyBudgetUsd <= 1000))
      problems.push('ai.monthlyBudgetUsd must be a number of US dollars from 0 to 1000')
    if (!(Number.isInteger(c.ai.perUserPerHour) && c.ai.perUserPerHour >= 1 && c.ai.perUserPerHour <= 200))
      problems.push('ai.perUserPerHour must be a whole number from 1 to 200')
  }
  if (c.mcp && typeof c.mcp.enabled !== 'boolean') problems.push('mcp.enabled must be true or false')
  if (c.kitReports && typeof c.kitReports.collect !== 'boolean') problems.push('kitReports.collect must be true or false')
  return problems
}
