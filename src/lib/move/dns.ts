/**
 * What a domain's DNS says before (and after) a move: who runs its name servers, who to write to,
 * its registrar, the web records that change, the mail records that must not, CAA and TTLs. Pure
 * apart from the resolver and fetch it is given, so tests need no network. Used by `pnpm kit:dns`
 * and the admin's «Flytteliste».
 */
import { Resolver as NodeResolver } from 'node:dns/promises'

export type WebRecord = { type: 'A' | 'AAAA' | 'CNAME'; value: string; ttl?: number }
export type Provider = { name: string; site: string }
export type Registrar = { name: string; email?: string }
export type MailRecords = { mx: string[]; spf: string[]; dmarc: string[]; dkim: { selector: string; value: string }[]; verification: string[] }

export type DomainReport = {
  domain: string
  checkedAt: string
  nameservers: string[]
  provider?: Provider
  /** The zone's contact from its SOA record (often hostmaster@ the DNS provider). */
  soaContact?: string
  registrar?: Registrar
  web: { apex: WebRecord[]; www: WebRecord[] }
  mail: MailRecords
  /** Certificate authorities CAA allows; empty when the domain has no CAA records (any may issue). */
  caa: string[]
  /** The longest TTL of the web records, from the domain's own name servers when they answer. */
  ttl?: number
  /** Lookups that failed, in plain words. */
  problems: string[]
}

/** The lookups used, as node:dns/promises names them. */
export type Lookup = Pick<NodeResolver, 'resolveNs' | 'resolveSoa' | 'resolve4' | 'resolve6' | 'resolveCname' | 'resolveMx' | 'resolveTxt' | 'resolveCaa'>
export type DnsDeps = {
  resolver: Lookup
  /** A resolver that asks the given name servers (IP addresses) directly, for their TTLs. */
  authoritative?: (servers: string[]) => Lookup
  fetch?: typeof fetch
}

// Name server endings of common DNS providers. Unknown ones are shown by their name servers.
const PROVIDERS: [RegExp, Provider][] = [
  [/\.ns\.cloudflare\.com$/, { name: 'Cloudflare', site: 'https://www.cloudflare.com' }],
  [/\.hyp\.net$/, { name: 'Domeneshop', site: 'https://domene.shop' }],
  [/\.one\.com$/, { name: 'one.com', site: 'https://www.one.com' }],
  [/\.uniweb\.no$/, { name: 'Uniweb', site: 'https://www.uniweb.no' }],
  [/\.webhuset\.no$/, { name: 'Webhuset', site: 'https://www.webhuset.no' }],
  [/\.proisp\.no$/, { name: 'PRO ISP', site: 'https://www.proisp.no' }],
  [/\.loopia\.(se|no|com)$/, { name: 'Loopia', site: 'https://www.loopia.no' }],
  [/\.domaincontrol\.com$/, { name: 'GoDaddy', site: 'https://www.godaddy.com' }],
  [/\.registrar-servers\.com$/, { name: 'Namecheap', site: 'https://www.namecheap.com' }],
  [/\.azure-dns\.(com|net|org|info)$/, { name: 'Microsoft Azure DNS', site: 'https://portal.azure.com' }],
  [/\.awsdns-\d+\.(com|net|org|co\.uk)$/, { name: 'Amazon Route 53', site: 'https://console.aws.amazon.com/route53' }],
  [/\.googledomains\.com$/, { name: 'Google Cloud DNS', site: 'https://console.cloud.google.com/net-services/dns' }],
  [/\.digitalocean\.com$/, { name: 'DigitalOcean', site: 'https://cloud.digitalocean.com' }],
  [/\.hetzner\.(com|de)$/, { name: 'Hetzner', site: 'https://dns.hetzner.com' }],
  [/\.gandi\.net$/, { name: 'Gandi', site: 'https://www.gandi.net' }],
  [/\.ovh\.net$/, { name: 'OVH', site: 'https://www.ovh.com' }],
  [/\.wixdns\.net$/, { name: 'Wix', site: 'https://www.wix.com' }],
  [/\.dns-parking\.com$/, { name: 'Hostinger', site: 'https://www.hostinger.com' }],
  [/\.vercel-dns\.com$/, { name: 'Vercel', site: 'https://vercel.com' }],
]

export function providerOf(nameservers: string[]): Provider | undefined {
  for (const ns of nameservers) {
    const host = ns.toLowerCase().replace(/\.$/, '')
    const hit = PROVIDERS.find(([re]) => re.test(host))
    if (hit) return hit[1]
  }
  return undefined
}

/** An SOA contact («hostmaster.example.com», with «\.» for a dot in the user part) as an e-mail address. */
export function soaEmail(rname: string): string | undefined {
  const m = /^((?:[^.\\]|\\.)+)\.(.+\..+)$/.exec(rname.replace(/\.$/, ''))
  return m ? `${m[1].replace(/\\\./g, '.')}@${m[2]}` : undefined
}

// A hostname: labels of letters, digits and -, at least one dot, no scheme, port or path.
const HOSTNAME = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i
export const isDomainName = (s: string): boolean => HOSTNAME.test(s)

/** The registrable part of a host, as far as this needs it: without «www.». */
export const bareDomain = (host: string): string => host.toLowerCase().replace(/\.$/, '').replace(/^www\./, '')

// DKIM selectors most mail services use; a domain can have others, which only it knows.
const DKIM_SELECTORS = ['selector1', 'selector2', 'google', 'default', 'k1', 'k2', 's1', 's2', 'mail', 'dkim']
const RDAP_TIMEOUT_MS = 5000
const NORID = 'https://rdap.norid.no/'
const IANA_BOOTSTRAP = 'https://data.iana.org/rdap/dns.json'

const quiet = async <T>(p: Promise<T>): Promise<T | undefined> => { try { return await p } catch { return undefined } }
const isMissing = (e: unknown) => ['ENODATA', 'ENOTFOUND', 'NXDOMAIN'].includes((e as { code?: string })?.code ?? '')
/** A lookup that may find nothing: no records is an answer, any other failure is a problem. */
async function lookup<T>(what: string, p: Promise<T[]>, problems: string[]): Promise<T[]> {
  try { return await p } catch (e) { if (!isMissing(e)) problems.push(`${what}: ${(e as Error).message}`); return [] }
}

async function webRecords(name: string, r: Lookup, problems: string[]): Promise<WebRecord[]> {
  const cname = await lookup(`CNAME ${name}`, r.resolveCname(name), problems)
  if (cname.length) return cname.map((value) => ({ type: 'CNAME' as const, value }))
  const a = await lookup(`A ${name}`, r.resolve4(name, { ttl: true }), problems)
  const aaaa = await lookup(`AAAA ${name}`, r.resolve6(name, { ttl: true }), problems)
  return [...a.map((x) => ({ type: 'A' as const, value: x.address, ttl: x.ttl })), ...aaaa.map((x) => ({ type: 'AAAA' as const, value: x.address, ttl: x.ttl }))]
}

const joinTxt = (rows: string[][]) => rows.map((parts) => parts.join(''))

/** The registrar from RDAP: Norid for .no, else the server IANA lists for the top-level domain. */
export async function registrarOf(domain: string, fetchFn: typeof fetch): Promise<Registrar | undefined> {
  const get = async (url: string) => {
    if (!url.startsWith('https://')) return undefined
    const res = await fetchFn(url, { headers: { accept: 'application/rdap+json, application/json' }, signal: AbortSignal.timeout(RDAP_TIMEOUT_MS) })
    return res.ok ? ((await res.json()) as Record<string, unknown>) : undefined
  }
  const tld = domain.split('.').pop()!
  let base: string | undefined = tld === 'no' ? NORID : undefined
  if (!base) {
    const boot = (await get(IANA_BOOTSTRAP)) as { services?: [string[], string[]][] } | undefined
    base = boot?.services?.find(([tlds]) => tlds.includes(tld))?.[1].find((u) => u.startsWith('https://'))
  }
  if (!base) return undefined
  const data = await get(`${base.replace(/\/?$/, '/')}domain/${encodeURIComponent(domain)}`)
  type Entity = { roles?: string[]; vcardArray?: [string, [string, unknown, string, string][]]; entities?: Entity[] }
  const card = (e: Entity | undefined, field: string) => e?.vcardArray?.[1]?.find((row) => row[0] === field)?.[3]
  const registrar = ((data?.entities ?? []) as Entity[]).find((e) => e.roles?.includes('registrar'))
  const name = card(registrar, 'fn')
  if (!name) return undefined
  const email = card(registrar?.entities?.find((e) => e.roles?.includes('abuse')), 'email') ?? card(registrar, 'email')
  return { name: String(name), ...(email ? { email: String(email) } : {}) }
}

/** Looks the domain up. Every part that fails is listed under `problems`; the rest still comes back. */
export async function inspectDomain(input: string, deps: DnsDeps, now = new Date()): Promise<DomainReport> {
  const domain = bareDomain(input)
  if (!isDomainName(domain)) throw new Error(`«${input}» is not a domain name`)
  const r = deps.resolver
  const problems: string[] = []
  const nameservers = (await lookup('NS', r.resolveNs(domain), problems)).map((n) => n.toLowerCase())
  const soa = await quiet(r.resolveSoa(domain))
  const [apex, www] = [await webRecords(domain, r, problems), await webRecords(`www.${domain}`, r, problems)]
  const txt = joinTxt(await lookup('TXT', r.resolveTxt(domain), problems))
  const mail: MailRecords = {
    mx: (await lookup('MX', r.resolveMx(domain), problems)).sort((a, b) => a.priority - b.priority).map((m) => `${m.priority} ${m.exchange}`),
    spf: txt.filter((t) => /^v=spf1\b/i.test(t)),
    dmarc: joinTxt(await lookup('DMARC', r.resolveTxt(`_dmarc.${domain}`), problems)),
    dkim: [],
    verification: txt.filter((t) => !/^v=spf1\b/i.test(t)),
  }
  for (const selector of DKIM_SELECTORS) {
    const name = `${selector}._domainkey.${domain}`
    const cname = await quiet(r.resolveCname(name))
    const value = cname?.length ? `CNAME ${cname[0]}` : joinTxt((await quiet(r.resolveTxt(name))) ?? []).join('')
    if (value) mail.dkim.push({ selector, value })
  }
  const caa = (await lookup('CAA', r.resolveCaa(domain), problems)).flatMap((c) => (c.issue ? [c.issue] : c.issuewild ? [c.issuewild] : []))
  let ttl = Math.max(0, ...[...apex, ...www].map((x) => x.ttl ?? 0)) || undefined
  if (deps.authoritative && nameservers.length) {
    const ips = (await Promise.all(nameservers.slice(0, 2).map((ns) => quiet(r.resolve4(ns))))).flat().filter((x): x is string => typeof x === 'string')
    if (ips.length) {
      const own = deps.authoritative(ips)
      const ttls = [...(await quiet(own.resolve4(domain, { ttl: true }))) ?? [], ...(await quiet(own.resolve4(`www.${domain}`, { ttl: true }))) ?? []].map((x) => x.ttl)
      if (ttls.length) ttl = Math.max(...ttls)
    }
  }
  const registrar = deps.fetch ? await quiet(registrarOf(domain, deps.fetch)) : undefined
  const provider = providerOf(nameservers)
  const soaContact = soa ? soaEmail(soa.hostmaster) : undefined
  return {
    domain,
    checkedAt: now.toISOString(),
    nameservers,
    ...(provider ? { provider } : {}),
    ...(soaContact ? { soaContact } : {}),
    ...(registrar ? { registrar } : {}),
    web: { apex, www },
    mail,
    caa,
    ...(ttl ? { ttl } : {}),
    problems,
  }
}

/** The real resolver and fetch. */
export function liveDeps(): DnsDeps {
  return {
    resolver: new NodeResolver({ timeout: 4000, tries: 2 }),
    authoritative: (servers) => { const own = new NodeResolver({ timeout: 4000, tries: 1 }); own.setServers(servers); return own },
    fetch,
  }
}

/** The addresses a target value points at: an IP as it is, a host name looked up (A and AAAA). */
export async function addressesOf(value: string, r: Lookup): Promise<string[]> {
  const v = value.trim().replace(/\.$/, '')
  if (/^[\d.]+$|:/.test(v)) return [v]
  return [...((await quiet(r.resolve4(v))) ?? []), ...((await quiet(r.resolve6(v))) ?? [])]
}
