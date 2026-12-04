import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checklist, mailChanges, MANUAL } from '../../src/lib/move/checklist'
import { inspectDomain, isDomainName, providerOf, registrarOf, soaEmail, type Lookup } from '../../src/lib/move/dns'
import { dnsMail, mailtoHref } from '../../src/lib/move/mail'

type Zone = Record<string, Partial<Record<'NS' | 'A' | 'AAAA' | 'CNAME' | 'MX' | 'TXT' | 'CAA' | 'SOA', unknown>>>
const missing = () => Object.assign(new Error('queryA ENODATA'), { code: 'ENODATA' })
function fakeResolver(zone: Zone, ttl = 3600): Lookup {
  const get = async (name: string, type: keyof Zone[string]) => { const v = zone[name]?.[type]; if (v === undefined) throw missing(); return v }
  return {
    resolveNs: (n: string) => get(n, 'NS'),
    resolveSoa: (n: string) => get(n, 'SOA'),
    resolve4: async (n: string, o?: { ttl?: boolean }) => ((await get(n, 'A')) as string[]).map((address) => (o?.ttl ? { address, ttl } : address)),
    resolve6: async (n: string, o?: { ttl?: boolean }) => ((await get(n, 'AAAA')) as string[]).map((address) => (o?.ttl ? { address, ttl } : address)),
    resolveCname: (n: string) => get(n, 'CNAME'),
    resolveMx: (n: string) => get(n, 'MX'),
    resolveTxt: (n: string) => get(n, 'TXT'),
    resolveCaa: (n: string) => get(n, 'CAA'),
  } as unknown as Lookup
}

const ZONE: Zone = {
  'acme.no': {
    NS: ['ns1.hyp.net', 'ns2.hyp.net'],
    SOA: { hostmaster: 'hostmaster.hyp.net' },
    A: ['192.0.2.10'],
    MX: [{ priority: 20, exchange: 'mx2.acme.no' }, { priority: 10, exchange: 'acme-no.mail.protection.outlook.com' }],
    TXT: [['v=spf1 include:spf.protection.outlook.com -all'], ['MS=ms12345']],
  },
  'www.acme.no': { CNAME: ['acme.no'] },
  '_dmarc.acme.no': { TXT: [['v=DMARC1; p=none']] },
  'selector1._domainkey.acme.no': { CNAME: ['selector1-acme-no._domainkey.acme.onmicrosoft.com'] },
  'ns1.hyp.net': { A: ['198.51.100.1'] },
}

const rdap = (registrar: string) => (async (url: string) => {
  if (url === 'https://rdap.norid.no/domain/acme.no') return Response.json({ entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', registrar], ['email', {}, 'text', 'post@registrar.no']]] }] })
  return new Response('not found', { status: 404 })
}) as typeof fetch

test('the report names the DNS provider, its contact, the registrar, the web records and what mail needs', async () => {
  const r = await inspectDomain('WWW.Acme.no', { resolver: fakeResolver(ZONE), authoritative: () => fakeResolver(ZONE, 300), fetch: rdap('Domeneshop AS') }, new Date('2026-12-04T10:00:00Z'))
  assert.equal(r.domain, 'acme.no')
  assert.deepEqual(r.provider, { name: 'Domeneshop', site: 'https://domene.shop' })
  assert.equal(r.soaContact, 'hostmaster@hyp.net')
  assert.deepEqual(r.registrar, { name: 'Domeneshop AS', email: 'post@registrar.no' })
  assert.deepEqual(r.web.apex, [{ type: 'A', value: '192.0.2.10', ttl: 3600 }])
  assert.deepEqual(r.web.www, [{ type: 'CNAME', value: 'acme.no' }])
  assert.deepEqual(r.mail.mx, ['10 acme-no.mail.protection.outlook.com', '20 mx2.acme.no'])
  assert.deepEqual(r.mail.spf, ['v=spf1 include:spf.protection.outlook.com -all'])
  assert.deepEqual(r.mail.verification, ['MS=ms12345'])
  assert.deepEqual(r.mail.dmarc, ['v=DMARC1; p=none'])
  assert.deepEqual(r.mail.dkim, [{ selector: 'selector1', value: 'CNAME selector1-acme-no._domainkey.acme.onmicrosoft.com' }])
  assert.deepEqual(r.caa, [])
  assert.equal(r.ttl, 300, 'the TTL from the domain\'s own name servers, not a cache')
  assert.deepEqual(r.problems, [])
})

test('a lookup that fails is a problem; no records is not', async () => {
  const resolver = fakeResolver(ZONE)
  resolver.resolveCaa = async () => { throw Object.assign(new Error('timeout'), { code: 'ETIMEOUT' }) }
  const r = await inspectDomain('acme.no', { resolver })
  assert.deepEqual(r.problems, ['CAA: timeout'])
  assert.equal(r.registrar, undefined, 'no fetch, no RDAP')
})

test('only domain names are looked up', async () => {
  assert.ok(isDomainName('acme.no') && isDomainName('www.acme.co.uk'))
  for (const bad of ['localhost', 'acme', 'http://acme.no', 'acme.no/x', '10.0.0.1', 'acme.no:443', '-acme.no']) assert.equal(isDomainName(bad), false, bad)
  await assert.rejects(inspectDomain('localhost', { resolver: fakeResolver({}) }), /not a domain name/)
})

test('providers come from name server names; SOA contacts become addresses', () => {
  assert.equal(providerOf(['kim.ns.cloudflare.com.'])?.name, 'Cloudflare')
  assert.equal(providerOf(['ns-1.awsdns-01.org'])?.name, 'Amazon Route 53')
  assert.equal(providerOf(['ns1.example.net']), undefined)
  assert.equal(soaEmail('dns\\.admin.acme.no'), 'dns.admin@acme.no')
  assert.equal(soaEmail('hostmaster.acme.no.'), 'hostmaster@acme.no')
})

test('RDAP outside .no goes through the IANA list, https only', async () => {
  const urls: string[] = []
  const f = (async (url: string) => {
    urls.push(url)
    if (url.includes('iana')) return Response.json({ services: [[['com'], ['http://insecure.example/', 'https://rdap.verisign.com/com/v1/']]] })
    return Response.json({ entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'Registrar Inc']]], entities: [{ roles: ['abuse'], vcardArray: ['vcard', [['email', {}, 'text', 'abuse@reg.example']]] }] }] })
  }) as typeof fetch
  assert.deepEqual(await registrarOf('acme.com', f), { name: 'Registrar Inc', email: 'abuse@reg.example' })
  assert.deepEqual(urls, ['https://data.iana.org/rdap/dns.json', 'https://rdap.verisign.com/com/v1/domain/acme.com'])
})

test('the checklist reads the DNS before the move and checks the result after it', async () => {
  const before = await inspectDomain('acme.no', { resolver: fakeResolver(ZONE) })
  const targets = [{ name: '@' as const, type: 'A' as const, value: '203.0.113.5' }, { name: 'www' as const, type: 'CNAME' as const, value: 'acme.hosait.com' }]
  const byId = (items: ReturnType<typeof checklist>) => Object.fromEntries(items.map((i) => [i.id, i]))

  const first = byId(checklist({ report: before, baseline: before, targets: [], targetAddresses: [], done: {} }))
  assert.equal(first.dnsAdmin.status, 'ok')
  assert.match(first.dnsAdmin.detail!, /Domeneshop · hostmaster@hyp\.net/)
  assert.equal(first.ttl.status, 'todo', 'TTL 3600 must come down first')
  assert.equal(first.targets.status, 'todo')
  assert.equal(first.apexPoints.status, 'unknown', 'nothing to compare with until the targets are in')
  assert.equal(first.hosaitDomain.status, 'todo')
  assert.equal(Object.values(first).filter((i) => !i.auto).length, MANUAL.length)

  const moved: typeof ZONE = { ...ZONE, 'acme.no': { ...ZONE['acme.no'], A: ['203.0.113.5'] }, 'www.acme.no': { CNAME: ['acme.hosait.com'] } }
  assert.equal(first.mailSame.status, 'unknown', 'nothing to compare with on the first lookup')
  const after = await inspectDomain('acme.no', { resolver: fakeResolver(moved) }, new Date(Date.parse(before.checkedAt) + 86_400_000))
  const done = byId(checklist({ report: after, baseline: before, targets, targetAddresses: ['203.0.113.5'], https: { apex: true, www: true }, done: { hosaitDomain: true } }))
  assert.equal(done.apexPoints.status, 'ok')
  assert.equal(done.wwwPoints.status, 'ok')
  assert.equal(done.https.status, 'ok')
  assert.equal(done.mailSame.status, 'ok')
  assert.equal(done.hosaitDomain.status, 'ok')
})

test('a mail record lost in the move is caught', () => {
  const mail = { mx: ['10 mx.acme.no'], spf: ['v=spf1 -all'], dmarc: [], dkim: [{ selector: 'google', value: 'v=DKIM1; k=rsa; p=AAA' }], verification: [] }
  assert.deepEqual(mailChanges(mail, { ...mail }), [])
  assert.deepEqual(mailChanges(mail, { ...mail, mx: [], dkim: [] }), ['MX', 'DKIM'])
  assert.deepEqual(mailChanges(mail, { ...mail, dkim: [...mail.dkim, { selector: 'k1', value: 'new' }] }), [], 'a new DKIM key is fine')
})

test('the mail lists what to set, what is there now and what to leave, in Norwegian or English', async () => {
  const r = await inspectDomain('acme.no', { resolver: fakeResolver(ZONE) })
  const nb = dnsMail(r, { targets: [], when: 'tirsdag 12. januar kl. 09', contact: 'Kari, 900 00 000' })
  assert.equal(nb.to, undefined, 'a known provider\'s SOA address is not the customer\'s DNS admin')
  assert.match(nb.subject, /acme\.no/)
  assert.match(nb.body, /til Hosait tirsdag 12\. januar kl\. 09\./)
  assert.match(nb.body, /\[verdiene fra Hosait: Innstillinger → Domener\]/)
  assert.match(nb.body, /acme\.no\s+A\s+192\.0\.2\.10/)
  assert.match(nb.body, /Ikke endre[\s\S]*MX\s+10 acme-no\.mail\.protection\.outlook\.com[\s\S]*_dmarc\.acme\.no\s+TXT\s+v=DMARC1[\s\S]*selector1\._domainkey\.acme\.no\s+CNAME/)
  assert.match(nb.body, /TTL er 3600 sekunder/)
  assert.match(nb.body, /Kari, 900 00 000$/)
  const en = dnsMail({ ...r, provider: undefined }, { targets: [{ name: 'www', type: 'CNAME', value: 'acme.hosait.com' }] }, 'en')
  assert.equal(en.to, 'hostmaster@hyp.net')
  assert.match(en.body, /Set:\n\s+www\.acme\.no\s+CNAME\s+acme\.hosait\.com/)
  assert.match(mailtoHref(en), /^mailto:hostmaster%40hyp\.net\?subject=DNS%20change/)
})
