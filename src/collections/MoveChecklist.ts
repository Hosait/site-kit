import type { Endpoint, GlobalConfig, PayloadRequest } from 'payload'

import { canPublish } from '@/access/siteAccess'
import { msg, tr } from '@/lib/admin-i18n'
import { hiddenUnless } from '@/lib/admin-nav'
import { audit } from '@/lib/analytics/audit'
import { checklist, MANUAL, type Target } from '@/lib/move/checklist'
import { bareDomain, isDomainName, liveDeps, type DomainReport } from '@/lib/move/dns'
import { dnsMail } from '@/lib/move/mail'
import { runMoveCheck, type MoveCheck } from '@/lib/move/run'
import { DEFAULT_SITE, SITES } from '@/lib/sites'

const SLUG = 'move-checklist'
/** One DNS run at a time for the whole site, at most every 15 seconds. */
const MIN_GAP_MS = 15_000

type Doc = {
  domain?: string | null
  targets?: Target[] | null
  when?: string | null
  contact?: string | null
  done?: Record<string, boolean | null> | null
  baseline?: DomainReport | null
  lastCheck?: MoveCheck | null
}

const mayUse = (req: PayloadRequest) => canPublish(req.user as never)
const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status })

/** What the panel shows: the checks read from the DNS, who runs it, and the mail in both languages. */
function view(doc: Doc, language: string | undefined) {
  const check = doc.lastCheck ?? null
  const targets = doc.targets ?? []
  const items = checklist({ report: check?.report ?? null, baseline: doc.baseline ?? null, targets, targetAddresses: check?.targetAddresses ?? [], https: check?.https, done: doc.done ?? {} })
  const r = check?.report
  const options = { targets, when: doc.when ?? undefined, contact: doc.contact ?? undefined }
  return {
    checkedAt: r?.checkedAt ?? null,
    items: items.filter((i) => i.auto).map((i) => ({ ...i, text: tr(i.text, language) })),
    open: items.filter((i) => i.status === 'todo' || i.status === 'warn').length,
    total: items.length,
    dns: r ? { nameservers: r.nameservers, provider: r.provider ?? null, soaContact: r.soaContact ?? null, registrar: r.registrar ?? null, problems: r.problems } : null,
    mail: r ? { nb: dnsMail(r, options, 'nb'), en: dnsMail(r, options, 'en') } : null,
  }
}

/**
 * GET /api/globals/move-checklist/check: the checklist as last checked. POST: looks the domain up
 * again (dns.ts), keeps the first result as the baseline the mail records are compared with
 * (`?baseline=1` takes a new one), and returns the same. For admins and publishers.
 */
export const moveCheckEndpoint: Endpoint = {
  path: '/check',
  method: 'post',
  handler: async (req) => {
    if (!mayUse(req)) return reply(403, { error: tr(msg('Bare administratorer og publiserere kan bruke flyttelisten.'), req.i18n?.language) })
    const doc = (await req.payload.findGlobal({ slug: SLUG as never, depth: 0, overrideAccess: true })) as unknown as Doc
    const language = req.i18n?.language
    const domain = doc.domain ? bareDomain(doc.domain) : ''
    if (!isDomainName(domain)) return reply(400, { error: tr(msg('Skriv inn domenet først, for eksempel firma.no, og lagre.'), language) })
    const last = doc.lastCheck?.report?.checkedAt
    if (last && Date.now() - Date.parse(last) < MIN_GAP_MS) return reply(429, { error: tr(msg('Vent litt før du sjekker igjen.'), language) })
    const check = await runMoveCheck(domain, doc.targets ?? [], { ...liveDeps(), fetch })
    const fresh = !doc.baseline || doc.baseline.domain !== check.report.domain || new URL(req.url ?? 'http://x').searchParams.get('baseline') === '1'
    const data = { lastCheck: check, ...(fresh ? { baseline: check.report } : {}) }
    await req.payload.updateGlobal({ slug: SLUG as never, data: data as never, depth: 0, overrideAccess: true, context: { moveCheck: true } })
    return reply(200, view({ ...doc, ...data }, language))
  },
}

export const moveViewEndpoint: Endpoint = {
  path: '/check',
  method: 'get',
  handler: async (req) => {
    if (!mayUse(req)) return reply(403, { error: tr(msg('Bare administratorer og publiserere kan bruke flyttelisten.'), req.i18n?.language) })
    const doc = (await req.payload.findGlobal({ slug: SLUG as never, depth: 0, overrideAccess: true })) as unknown as Doc
    return reply(200, view(doc, req.i18n?.language))
  },
}

const defaultDomain = () => {
  try { return bareDomain(new URL(SITES[DEFAULT_SITE].origin).hostname) } catch { return undefined }
}

/**
 * «Flytteliste»: what has to be done before the site's domain moves to Hosait, and checked after.
 * The DNS checks and the mail to the DNS admin are in the panel (MovePanel); the steps a person
 * does are ticked below it. A change to the ticks goes in the audit log.
 */
export const MoveChecklist: GlobalConfig = {
  slug: SLUG,
  label: 'Flytteliste',
  admin: { group: 'Innstillinger', hidden: hiddenUnless.publisher, description: 'Det som må gjøres før og etter at domenet flytter til Hosait.' },
  access: { read: ({ req }) => mayUse(req), update: ({ req }) => mayUse(req) },
  endpoints: [moveCheckEndpoint, moveViewEndpoint],
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, req, context }) => {
        if (context?.moveCheck) return doc
        const before = (previousDoc as Doc)?.done ?? {}
        const now = (doc as Doc).done ?? {}
        const changed = Object.fromEntries(MANUAL.filter(([id]) => Boolean(before[id]) !== Boolean(now[id])).map(([id]) => [id, { fra: Boolean(before[id]), til: Boolean(now[id]) }]))
        if (Object.keys(changed).length) await audit(req.payload, req.user, msg('Endret flyttelisten'), changed)
        return doc
      },
    ],
  },
  fields: [
    { name: 'panel', type: 'ui', admin: { components: { Field: '/components/admin/MovePanel#MovePanel' } } },
    {
      name: 'domain',
      type: 'text',
      label: 'Domene',
      defaultValue: defaultDomain,
      admin: { description: 'Uten www, for eksempel firma.no.' },
      validate: (value: string | null | undefined) => !value || isDomainName(bareDomain(value)) || msg('Skriv et domenenavn, for eksempel firma.no.'),
    },
    {
      name: 'targets',
      type: 'array',
      label: 'Verdier fra Hosait',
      labels: { singular: 'Post', plural: 'Poster' },
      admin: { description: 'Postene Hosait viser under Innstillinger → Domener. De står i e-posten og brukes til å sjekke at domenet peker riktig.' },
      fields: [
        { type: 'row', fields: [
          { name: 'name', type: 'select', label: 'Navn', required: true, options: [{ label: 'Domenet (@)', value: '@' }, { label: 'www', value: 'www' }] },
          { name: 'type', type: 'select', label: 'Type', required: true, options: ['A', 'AAAA', 'CNAME', 'ALIAS'].map((t) => ({ label: t, value: t })) },
          { name: 'value', type: 'text', label: 'Verdi', required: true },
        ] },
      ],
    },
    { name: 'when', type: 'text', label: 'Når byttet skal skje', admin: { description: 'Slik det skal stå i e-posten, for eksempel «tirsdag 12. januar kl. 09».' } },
    { name: 'contact', type: 'textarea', label: 'Kontaktperson', admin: { description: 'Navn og telefon, nederst i e-posten.' } },
    {
      name: 'done',
      type: 'group',
      label: 'Gjort',
      admin: { description: 'Det du gjør selv. Kryss av og lagre.' },
      fields: MANUAL.map(([id, phase, text]) => ({ name: id, type: 'checkbox' as const, label: text, admin: { description: phase === 'before' ? 'Før byttet' : 'Etter byttet' } })),
    },
    { name: 'baseline', type: 'json', admin: { hidden: true } },
    { name: 'lastCheck', type: 'json', admin: { hidden: true } },
  ],
}
