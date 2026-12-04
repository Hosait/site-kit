/**
 * The move checklist: what has to be done before a site's domain moves to Hosait, and checked
 * after. Some items are read from the DNS (dns.ts), the rest are ticked by a person. Texts are
 * Norwegian; the admin shows them in the reader's language (tr), kit:dns in English.
 */
import type { DomainReport, MailRecords } from './dns'

export type Phase = 'before' | 'after'
export type Status = 'ok' | 'todo' | 'warn' | 'unknown'
export type Item = { id: string; phase: Phase; auto: boolean; status: Status; text: string; detail?: string }
/** A record to set, from Hosait's Settings → Domains. `name` is «@» for the domain itself or «www». */
export type Target = { name: '@' | 'www'; type: 'A' | 'AAAA' | 'CNAME' | 'ALIAS'; value: string }

/** Ticked by a person: [id, phase, text]. */
export const MANUAL: [string, Phase, string][] = [
  ['hosaitDomain', 'before', 'Domenet er lagt inn og bekreftet i Hosait (Innstillinger → Domener)'],
  ['qualityChecks', 'before', 'qa:launch, qa:axe og qc har gått gjennom på forhåndsvisningen'],
  ['redirects', 'before', 'Gamle adresser er sjekket: hver av dem svarer eller sender videre (site-builder compare)'],
  ['forms', 'before', 'Skjemaene sender til riktige mottakere'],
  ['backup', 'before', 'Det gamle nettstedet er tatt vare på (eksport eller kopi)'],
  ['access', 'before', 'Tilgang til Google Search Console og analyse er klar'],
  ['dnsOrdered', 'before', 'Endringen er bestilt hos den som styrer DNS, med dato og klokkeslett'],
  ['launchOnDomain', 'after', 'qa:launch har gått gjennom på domenet'],
  ['sitemap', 'after', 'Nettstedskartet er sendt inn i Google Search Console'],
  ['oldHosting', 'after', 'Det gamle nettstedet er sagt opp, etter noen uker uten feil'],
]

const LOW_TTL = 300

/** Mail records that differ from the baseline, as «MX», «SPF» …; empty when they are the same. */
export function mailChanges(before: MailRecords, now: MailRecords): string[] {
  const same = (a: string[], b: string[]) => [...a].sort().join('\n') === [...b].sort().join('\n')
  const out: string[] = []
  if (!same(before.mx, now.mx)) out.push('MX')
  if (!same(before.spf, now.spf)) out.push('SPF')
  if (!same(before.dmarc, now.dmarc)) out.push('DMARC')
  // A DKIM key found before must still be there; new ones are fine.
  if (before.dkim.some((k) => !now.dkim.some((n) => n.selector === k.selector && n.value === k.value))) out.push('DKIM')
  return out
}

export type ChecklistInput = {
  report: DomainReport | null
  baseline: DomainReport | null
  targets: Target[]
  /** The addresses the targets point at (dns.addressesOf), when they could be looked up. */
  targetAddresses: string[]
  /** Whether https://<domain> and https://www.<domain> answer, when that was tried. */
  https?: { apex: boolean; www: boolean }
  done: Record<string, boolean | null | undefined>
}

export function checklist(i: ChecklistInput): Item[] {
  const r = i.report
  const items: Item[] = []
  const add = (id: string, phase: Phase, status: Status, text: string, detail?: string) => items.push({ id, phase, auto: true, status, text, ...(detail ? { detail } : {}) })

  // Before
  if (!r) add('lookup', 'before', 'todo', 'Slå opp domenet')
  else {
    const who = r.provider?.name ?? r.nameservers.join(', ')
    add('dnsAdmin', 'before', r.nameservers.length ? 'ok' : 'warn', 'Finn ut hvem som styrer DNS for domenet', who ? `${who}${r.soaContact ? ` · ${r.soaContact}` : ''}` : undefined)
    add('registrar', 'before', r.registrar ? 'ok' : 'unknown', 'Finn registraren', r.registrar ? `${r.registrar.name}${r.registrar.email ? ` · ${r.registrar.email}` : ''}` : undefined)
    const keep = [r.mail.mx.length ? 'MX' : '', r.mail.spf.length ? 'SPF' : '', r.mail.dmarc.length ? 'DMARC' : '', r.mail.dkim.length ? 'DKIM' : ''].filter(Boolean)
    add('mailKept', 'before', 'ok', 'E-postpostene skal ikke endres', keep.length ? keep.join(', ') : undefined)
    add('caa', 'before', r.caa.length ? 'warn' : 'ok', 'CAA tillater sertifikatet', r.caa.length ? `CAA: ${r.caa.join(', ')}` : undefined)
    add('ttl', 'before', r.ttl === undefined ? 'unknown' : r.ttl <= LOW_TTL ? 'ok' : 'todo', 'TTL er senket til 300 sekunder dagen før', r.ttl !== undefined ? `TTL ${r.ttl} s` : undefined)
  }
  add('targets', 'before', i.targets.length ? 'ok' : 'todo', 'Verdiene fra Hosait er lagt inn', i.targets.map((t) => `${t.name} ${t.type} ${t.value}`).join(' · ') || undefined)

  // After
  const pointed = (records: DomainReport['web']['apex']) => records.length > 0 && i.targetAddresses.length > 0 && records.every((x) => x.type === 'CNAME' ? i.targets.some((t) => t.value.replace(/\.$/, '') === x.value.replace(/\.$/, '')) : i.targetAddresses.includes(x.value))
  const pointedStatus = (records: DomainReport['web']['apex']): Status => (!r || !i.targetAddresses.length ? 'unknown' : pointed(records) ? 'ok' : 'todo')
  add('apexPoints', 'after', pointedStatus(r?.web.apex ?? []), 'Domenet peker til Hosait', r ? r.web.apex.map((x) => `${x.type} ${x.value}`).join(', ') : undefined)
  add('wwwPoints', 'after', pointedStatus(r?.web.www ?? []), 'www peker til Hosait', r ? r.web.www.map((x) => `${x.type} ${x.value}`).join(', ') : undefined)
  // Before the switch the old site answers, so https only says something once both names point here.
  const both = pointedStatus(r?.web.apex ?? []) === 'ok' && pointedStatus(r?.web.www ?? []) === 'ok'
  add('https', 'after', !i.https || !both ? 'unknown' : i.https.apex && i.https.www ? 'ok' : 'todo', 'Begge adressene svarer over https')
  // Compared with the first lookup, once there is a later one.
  const changed = r && i.baseline && i.baseline.checkedAt < r.checkedAt ? mailChanges(i.baseline.mail, r.mail) : null
  add('mailSame', 'after', changed === null ? 'unknown' : changed.length ? 'warn' : 'ok', 'E-postpostene er som før flyttingen', changed?.length ? `Endret: ${changed.join(', ')}` : undefined)

  for (const [id, phase, text] of MANUAL) items.push({ id, phase, auto: false, status: i.done[id] ? 'ok' : 'todo', text })
  const order: Phase[] = ['before', 'after']
  return items.sort((a, b) => order.indexOf(a.phase) - order.indexOf(b.phase))
}
