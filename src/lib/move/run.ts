/**
 * One run of the move check: the DNS report, the addresses Hosait's records point at, and whether
 * the domain answers over https. Used by `pnpm kit:dns` and the admin's «Flytteliste».
 */
import { addressesOf, inspectDomain, type DnsDeps, type DomainReport } from './dns'
import type { Target } from './checklist'

export type MoveCheck = { report: DomainReport; targetAddresses: string[]; https: { apex: boolean; www: boolean } }

const HTTPS_TIMEOUT_MS = 8000

async function answers(url: string, fetchFn: typeof fetch): Promise<boolean> {
  try {
    const res = await fetchFn(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(HTTPS_TIMEOUT_MS) })
    return res.status < 400
  } catch {
    return false
  }
}

export async function runMoveCheck(domain: string, targets: Target[], deps: DnsDeps & { fetch: typeof fetch }): Promise<MoveCheck> {
  const report = await inspectDomain(domain, deps)
  const targetAddresses = [...new Set((await Promise.all(targets.map((t) => addressesOf(t.value, deps.resolver)))).flat())]
  const [apex, www] = await Promise.all([answers(`https://${report.domain}/`, deps.fetch), answers(`https://www.${report.domain}/`, deps.fetch)])
  return { report, targetAddresses, https: { apex, www } }
}

/** «@=A:203.0.113.5» or «www=CNAME:acme.hosait.com» as a target. */
export function parseTarget(s: string): Target {
  const m = /^(@|www)=(A|AAAA|CNAME|ALIAS):(\S+)$/i.exec(s.trim())
  if (!m) throw new Error(`«${s}»: write a target as @=A:<address> or www=CNAME:<host>`)
  return { name: m[1].toLowerCase() as Target['name'], type: m[2].toUpperCase() as Target['type'], value: m[3] }
}
