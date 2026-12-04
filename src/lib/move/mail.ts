/**
 * The e-mail to whoever runs a domain's DNS, asking for the records that move the site to Hosait
 * and naming the records that must stay. Only text: the kit never sends it; the admin offers a
 * copy button and a mailto: link, kit:dns writes it to mail.md.
 */
import type { DomainReport } from './dns'
import type { Target } from './checklist'

export type MailLanguage = 'nb' | 'en'
export type DnsMail = { to?: string; subject: string; body: string }
export type MailOptions = { targets: Target[]; when?: string; contact?: string }

const T = {
  nb: {
    subject: (d: string) => `DNS-endring for ${d}: nettstedet flytter til Hosait`,
    hello: 'Hei,',
    intro: (d: string, when?: string) => `Vi flytter nettstedet ${d} til Hosait${when ? ` ${when}` : ''}. Kan dere endre disse DNS-postene for ${d}?`,
    change: 'Sett:',
    placeholder: '[verdiene fra Hosait: Innstillinger → Domener]',
    now: 'Det som står der nå:',
    none: '(ingen)',
    keep: 'Ikke endre disse (e-post og bekreftelser):',
    ttl: (s: number) => `TTL er ${s} sekunder nå. Senk den gjerne til 300 sekunder minst ett døgn før, så går byttet raskt.`,
    caa: (c: string) => `Domenet har CAA-poster (${c}). Sjekk med Hosait at de tillater sertifikatet for nettstedet.`,
    end: 'Gi beskjed når det er gjort, eller hvis noe er uklart.',
    bye: 'Hilsen',
  },
  en: {
    subject: (d: string) => `DNS change for ${d}: the website moves to Hosait`,
    hello: 'Hello,',
    intro: (d: string, when?: string) => `We are moving the website ${d} to Hosait${when ? ` ${when}` : ''}. Could you change these DNS records for ${d}?`,
    change: 'Set:',
    placeholder: '[the values from Hosait: Settings → Domains]',
    now: 'What is there now:',
    none: '(none)',
    keep: 'Please leave these as they are (e-mail and verification):',
    ttl: (s: number) => `The TTL is ${s} seconds now. Please lower it to 300 seconds at least a day before, so the switch is quick.`,
    caa: (c: string) => `The domain has CAA records (${c}). Please check with Hosait that they allow the website's certificate.`,
    end: 'Please let us know when it is done, or if anything is unclear.',
    bye: 'Best regards',
  },
}

const row = (name: string, type: string, value: string) => `  ${name.padEnd(28)} ${type.padEnd(6)} ${value}`

export function dnsMail(r: DomainReport, o: MailOptions, language: MailLanguage = 'nb'): DnsMail {
  const t = T[language]
  const d = r.domain
  const lines = [t.hello, '', t.intro(d, o.when), '', t.change]
  if (o.targets.length) for (const x of o.targets) lines.push(row(x.name === '@' ? d : `www.${d}`, x.type, x.value))
  else lines.push(`  ${t.placeholder}`)
  lines.push('', t.now)
  const now = [...r.web.apex.map((x) => row(d, x.type, x.value)), ...r.web.www.map((x) => row(`www.${d}`, x.type, x.value))]
  lines.push(...(now.length ? now : [`  ${t.none}`]))
  const keep = [
    ...r.mail.mx.map((v) => row(d, 'MX', v)),
    ...r.mail.spf.map((v) => row(d, 'TXT', v)),
    ...r.mail.verification.map((v) => row(d, 'TXT', v)),
    ...r.mail.dmarc.map((v) => row(`_dmarc.${d}`, 'TXT', v)),
    ...r.mail.dkim.map((k) => (k.value.startsWith('CNAME ') ? row(`${k.selector}._domainkey.${d}`, 'CNAME', k.value.slice(6)) : row(`${k.selector}._domainkey.${d}`, 'TXT', k.value))),
  ]
  if (keep.length) lines.push('', t.keep, ...keep)
  if (r.ttl && r.ttl > 300) lines.push('', t.ttl(r.ttl))
  if (r.caa.length) lines.push('', t.caa(r.caa.join(', ')))
  lines.push('', t.end, '', t.bye, ...(o.contact?.trim() ? [o.contact.trim()] : []))
  // A known provider's SOA address is the provider's own, not the customer's: then the user picks who to write to.
  const to = !r.provider && r.soaContact ? r.soaContact : undefined
  return { ...(to ? { to } : {}), subject: t.subject(d), body: lines.join('\n') }
}

/** A mailto: link for the mail (the user's own mail program sends it). */
export function mailtoHref(m: DnsMail): string {
  return `mailto:${m.to ? encodeURIComponent(m.to) : ''}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`
}
