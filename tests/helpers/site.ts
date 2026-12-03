/**
 * Test values taken from site/config.ts, so the unit tests pass for whatever locales, article kinds
 * and document types the site has (one locale or two), not only the demo's.
 */
import { readFileSync } from 'node:fs'

import { DEFAULT_LOCALE, LOCALES, SITE_CONFIG } from '../../src/lib/sites'

/** The default locale, and the second one (null on a one-locale site). */
export const L1 = DEFAULT_LOCALE
export const L2 = LOCALES.find((l) => l !== DEFAULT_LOCALE) ?? null
/** An article kind and a document type the site has. */
export const KIND = Object.keys(SITE_CONFIG.articleKinds)[0]
export const DOC_TYPE = Object.keys(SITE_CONFIG.documentTypes)[0]

/**
 * Fixtures write localized texts as `{ no, en }`. Here `no` becomes the default locale and `en` the
 * second one, which is dropped on a one-locale site. Everything else is copied as it is.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- fixtures are edited freely by the tests
export function inSiteLocales(value: unknown): any {
  if (Array.isArray(value)) return value.map(inSiteLocales)
  if (!value || typeof value !== 'object') return value
  const o = value as Record<string, unknown>
  const keys = Object.keys(o)
  if (keys.length && keys.every((k) => k === 'no' || k === 'en')) {
    const out: Record<string, unknown> = {}
    if ('no' in o) out[L1] = inSiteLocales(o.no)
    if ('en' in o && L2) out[L2] = inSiteLocales(o.en)
    return out
  }
  return Object.fromEntries(keys.map((k) => [k, inSiteLocales(o[k])]))
}

/** tests/fixtures/plan-minimal.json in the site's locales. */
export const minimalPlan = () => inSiteLocales(JSON.parse(readFileSync('tests/fixtures/plan-minimal.json', 'utf8')))
