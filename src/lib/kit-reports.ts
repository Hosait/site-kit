/**
 * Move reports (`site-builder learn --send`): the checks the collector runs before it stores one.
 * Pure, so the tests need no database. The collection and its endpoint are in
 * src/collections/KitReports.ts.
 */
import Ajv, { type ErrorObject } from 'ajv'

import schema from '../../schema/kit-report.schema.json'

/** A report is at most 2 MB, as `learn` caps it. */
export const MAX_REPORT_BYTES = 2 * 1024 * 1024
/** Reports each address may send in an hour. */
export const REPORTS_PER_HOUR = 10

const ajv = new Ajv({ allErrors: true, strict: false })
const check = ajv.compile(schema as object)
const fmt = (e: ErrorObject) => `${e.instancePath || '/'} ${e.message}`

export type KitReport = {
  version: 1
  createdAt: string
  kit: { name?: string | null; version?: string | null; commit?: string | null }
  site: { source?: string | null; host: string | null; newBase?: string | null }
  qc: { pass?: boolean; open?: { kind: string; count: number }[]; accepted?: unknown[]; rounds?: unknown[] } | null
  gaps: unknown[]
  map: { lowConfidence?: unknown[]; changed?: unknown[] }
  customBlocks: string[]
  samples: unknown[]
}

/** The problems with a report, as JSON Schema paths; empty means it can be stored. */
export function checkKitReport(data: unknown): string[] {
  return check(data) ? [] : (check.errors ?? []).slice(0, 20).map(fmt)
}

/** One line for the admin's list: what the report holds. */
export function reportSummary(r: KitReport): string {
  const open = (r.qc?.open ?? []).reduce((n, k) => n + (k.count ?? 0), 0)
  return [
    r.qc ? `qc ${r.qc.pass ? 'passed' : 'not passed'}, ${open} open` : 'no qc',
    `${r.qc?.accepted?.length ?? 0} accepted`,
    `${r.gaps.length} gaps`,
    `${(r.map.lowConfidence?.length ?? 0) + (r.map.changed?.length ?? 0)} map misses`,
    `${r.customBlocks.length} custom blocks`,
  ].join(' · ')
}

/** A per-address limit over a sliding hour, kept in memory (one web process per site on Hosait). */
export function hourlyLimiter(max = REPORTS_PER_HOUR, now: () => number = Date.now) {
  const seen = new Map<string, number[]>()
  return (key: string): boolean => {
    const t = now()
    const recent = (seen.get(key) ?? []).filter((at) => t - at < 3_600_000)
    if (seen.size > 10_000) seen.clear()
    if (recent.length >= max) { seen.set(key, recent); return true }
    seen.set(key, [...recent, t])
    return false
  }
}
