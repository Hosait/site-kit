// content: what the old site's content is, before map decides where it goes. Every page gets a
// content type (articles, stories, videos, plain pages, tag and category lists) and its date, and
// the site's people come from the CMS's own records. Where the site publishes the CMS's own
// description of a page (a Gatsby site's page-data.json: the template, the CMS type, its date and
// fields), that is read; otherwise the page itself tells: its address, JSON-LD and the date it
// shows. Writes content.json, which map follows, and content.md, the report a person reads, and
// corrects in content.json, before map.
import fs from 'node:fs'
import path from 'node:path'

import { parseDate } from './html.js'
import { get } from './net.js'
import { parseRobots } from './robots.js'

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const trimPath = (p) => p.replace(/\/+$/, '') || '/'
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const stripTags = (h) => clean(String(h).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"'))

/** Names of content types whose pages are articles (a CMS's «prismicArticle», «wpPost», «BlogPost»). */
const ARTICLE_WORDS = /article|artikk?el|artikler|post|news|nyhet|aktuelt|blogg?|stor(y|ies)|press|insight|innsikt/i
/** Tag and category pages: lists of other pages, which become redirects to the list they belong to. */
const TAXONOMY = /(^|[^a-z])(tags?|categor(y|ies)|topics?|emner?|kategori(er)?|stikkord|taxonom(y|ies))([^a-z]|$)/i
/** Words that name the kit's article kinds other than by their own name. */
const KIND_WORDS = { news: /news|nyhet|aktuelt|press|article|artikk?el|artikler|post/i, blog: /blogg?/i }
/** A CMS's top-level query key for one document (Gatsby source plugins name them so). */
const CMS_NODE = /^(prismic|contentful|sanity|wp|wordpress|strapi|datoCms|storyblok|markdownRemark|mdx|ghost|craft|directus)/i
/** A person's name: two to five words, each capitalised or a particle (van, de, af …), no digits. */
const NAME = /^\p{Lu}[\p{L}'’.-]*(?:\s+(?:\p{Lu}[\p{L}'’.-]*|van|von|de|der|den|da|di|du|la|le|af|al|bin|el)){1,4}$/u

/** The kit's article kind for a content type: its own name in the type, else a word that means it. */
export function kindOf(text, kinds) {
  return kinds.find((k) => new RegExp(k, 'i').test(text)) ?? kinds.find((k) => KIND_WORDS[k]?.test(text)) ?? (kinds.includes('news') ? 'news' : kinds[0])
}

const textOf = (v) => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(textOf).join(' ') : v && typeof v === 'object' ? (typeof v.text === 'string' ? v.text : typeof v.html === 'string' ? stripTags(v.html) : '') : '')
const first = (d, keys) => keys.map((k) => d?.[k]).find((v) => clean(textOf(v)))

/** A person from a CMS record: a name, a role and maybe a bio, in the record or its data. */
export function personOf(rec) {
  const d = rec?.data ?? rec?.frontmatter ?? rec
  if (!d || typeof d !== 'object') return null
  const name = clean(textOf(first(d, ['name', 'full_name', 'fullName', 'navn'])))
  const role = clean(textOf(first(d, ['role', 'position', 'job_title', 'jobTitle', 'stilling', 'tittel', 'title'])))
  if (!NAME.test(name) || !role || role.length > 300) return null
  const bio = clean(textOf(first(d, ['bio', 'biography', 'body', 'description', 'about'])))
  return { name, role, ...(bio ? { bio } : {}) }
}

/** The people in a page's CMS data: a list of two records or more that are nearly all people. */
export function peopleIn(data) {
  const out = []
  const walk = (v, key, depth) => {
    if (depth > 8 || !v || typeof v !== 'object') return
    const list = Array.isArray(v) ? v : Array.isArray(v.edges) ? v.edges.map((e) => e?.node) : Array.isArray(v.nodes) ? v.nodes : null
    if (list) {
      const found = list.map(personOf).filter(Boolean)
      if (found.length >= 2 && found.length >= list.length * 0.8) return void out.push(...found.map((p) => ({ ...p, group: key })))
      return list.forEach((x) => walk(x, key, depth + 1))
    }
    for (const [k, x] of Object.entries(v)) walk(x, k, depth + 1)
  }
  walk(data, '', 0)
  return out
}

/**
 * One page's entry from a Gatsby page-data.json: its template (the component's name), the CMS
 * type of the document it shows, that document's date (a date field it has, else when it was first
 * published) and fields, and the people on it.
 */
export function fromGatsby(json) {
  const template = String(json?.componentChunkName ?? '').replace(/^component---/, '').replace(/-(js|jsx|ts|tsx)$/, '').replace(/^src-/, '').replace(/-/g, '/') || undefined
  const data = json?.result?.data ?? {}
  const [cmsType, node] = Object.entries(data).find(([k, v]) => CMS_NODE.test(k) && v && typeof v === 'object' && !v.edges && !v.nodes) ?? []
  const fields = node?.data ?? node?.frontmatter ?? node
  const date = node && (parseDate(textOf(first(fields, ['date', 'published', 'publish_date', 'publication_date', 'post_date', 'release_date', 'publishedAt']))) ?? parseDate(node.first_publication_date ?? node.date ?? node.publishedAt))
  const people = peopleIn(data)
  return { ...(template ? { template } : {}), ...(cmsType ? { cmsType } : {}), ...(date ? { date } : {}), ...(fields && typeof fields === 'object' ? { fields: Object.keys(fields).sort() } : {}), ...(people.length ? { people } : {}) }
}

/**
 * The content model, from extract.json's pages and what the CMS said about each (by path).
 * A type is a CMS type, else a template name from the CMS, else the folder a page sits in. Its
 * target: taxonomy (tag and category lists), article (three pages or more, nearly all dated, and
 * a CMS type named as articles, or a folder of dated pages), else page.
 * @param {object[]} pages
 * @param {Map<string, ReturnType<typeof fromGatsby>>} [cms]
 * @param {{ kinds?: string[] }} [opts]
 */
export function contentModel(pages, cms = new Map(), { kinds = ['news'] } = {}) {
  const byType = new Map()
  const entries = {}
  for (const p of pages) {
    const key = trimPath(p.path)
    const c = cms.get(key) ?? {}
    const segs = key.split('/').filter(Boolean)
    const id = c.cmsType ?? c.template ?? (segs.length >= 2 ? `/${segs.slice(0, -1).join('/')}/` : 'pages')
    const date = c.date ?? p.published ?? p.dateShown
    entries[key] = { type: id, ...(date ? { date } : {}) }
    const t = byType.get(id) ?? { id, source: c.cmsType || c.template ? 'cms' : 'address', ...(c.template ? { template: c.template } : {}), paths: [], dated: 0, jsonLd: 0, fields: c.fields }
    t.paths.push(key)
    if (date) t.dated++
    if (p.article) t.jsonLd++
    byType.set(id, t)
  }
  const types = [...byType.values()].map(({ paths, dated, jsonLd, fields, ...t }) => {
    const lists = paths.map((x) => x.split('/').filter(Boolean))
    let n = 0
    while (lists.every((l) => l.length > n && l[n] === lists[0][n])) n++
    const common = lists[0].slice(0, n)
    const prefix = '/' + common.join('/') + (common.length ? '/' : '')
    const named = `${t.id} ${t.template ?? ''} ${prefix}`
    const share = dated / paths.length
    let target = 'page'
    let listing
    if (paths.length >= 2 && (TAXONOMY.test(t.id) || TAXONOMY.test(t.template ?? '') || TAXONOMY.test(prefix))) {
      target = 'taxonomy'
      // The list the tags belong to: the address before its tag segment («/videos/tag/x» → /videos).
      const segs = prefix.split('/').filter(Boolean)
      const at = segs.findIndex((s) => TAXONOMY.test(s))
      listing = '/' + segs.slice(0, at < 0 ? segs.length : at).join('/')
    } else if (paths.length >= 3 && share >= 0.8 && (jsonLd * 2 >= paths.length || (t.source === 'cms' ? ARTICLE_WORDS.test(named) : t.id !== 'pages'))) {
      target = 'article'
    }
    const dates = paths.map((x) => entries[x].date).filter(Boolean).sort()
    return {
      ...t,
      count: paths.length,
      prefix,
      target,
      ...(target === 'article' ? { kind: kindOf(named, kinds) } : {}),
      ...(listing ? { listing } : {}),
      dated: Math.round(share * 100) / 100,
      ...(dates.length ? { dates: [dates[0], dates.at(-1)] } : {}),
      ...(fields?.length ? { fields } : {}),
      examples: paths.slice(0, 3),
    }
  }).sort((a, b) => b.count - a.count)
  const people = []
  const seen = new Set()
  for (const [key, c] of cms) for (const p of c.people ?? []) if (!seen.has(p.name.toLowerCase())) { seen.add(p.name.toLowerCase()); people.push({ ...p, page: key }) }
  return { version: 1, types, pages: entries, ...(people.length ? { people } : {}) }
}

/** content.md: the types, what each becomes, and the people, for a person to check before map. */
export function contentReport(model) {
  const row = (t) => `| ${t.id} | ${t.count} | ${t.prefix} | ${Math.round(t.dated * 100)} %${t.dates ? ` (${t.dates[0]} – ${t.dates[1]})` : ''} | **${t.target}**${t.kind ? ` (${t.kind})` : ''}${t.listing ? ` → ${t.listing}` : ''} | ${t.examples[0]} |`
  const many = model.types.filter((t) => t.count >= 2 || t.target !== 'page')
  const single = model.types.filter((t) => !many.includes(t))
  const unsure = model.types.filter((t) => t.target === 'page' && t.count >= 3 && t.dated >= 0.8)
  return `# Content model: ${model.source ?? ''}

${model.cms ? `Read from the CMS's own page data (${model.cms}) and the pages.` : 'Read from the pages: their addresses, templates, JSON-LD and the dates they show.'}
Check that each type goes where it should, and change \`target\` (article, page, taxonomy) or \`kind\` in content.json before \`map\`.

| Type | Pages | Address | Dated | Becomes | Example |
|---|---|---|---|---|---|
${many.map(row).join('\n')}
${single.length ? `\n${single.length} pages of their own (pages): ${single.map((t) => t.examples[0]).join(', ')}\n` : ''}${unsure.length ? `\nDated, but named as neither articles nor news: ${unsure.map((t) => `${t.id} (${t.count})`).join(', ')}. They stay pages; set target article if they belong in an article feed.\n` : ''}
## People
${model.people?.length ? model.people.map((p) => `- ${p.name}: ${p.role}${p.group ? ` (${p.group})` : ''}`).join('\n') : 'None found in the CMS data; map still finds people on the pages (name, role, photo, e-mail).'}
`
}

/**
 * Reads each page's page-data.json from a Gatsby site (once; cached in <out>/cms/), politely: the
 * site's robots.txt, one request at a time.
 */
async function gatsbyData(out, origin, pages, { allowPrivate, log, budgetMs }) {
  const deadline = Date.now() + budgetMs
  const fetchText = async (url) => { const r = await get(url, { allowPrivate, accept: 'application/json' }); return r.status === 200 ? r.body.toString('utf8') : null }
  const robots = parseRobots((await fetchText(`${origin}/robots.txt`).catch(() => null)) ?? '')
  const dir = path.join(out, 'cms')
  fs.mkdirSync(dir, { recursive: true })
  const cms = new Map()
  for (const p of pages) {
    const key = trimPath(p.path)
    const dataPath = `/page-data/${key === '/' ? 'index' : key.slice(1)}/page-data.json`
    const file = path.join(dir, `${key === '/' ? 'index' : key.slice(1).replace(/\//g, '__')}.json`)
    if (!fs.existsSync(file)) {
      if (Date.now() > deadline || !robots.allowed(dataPath)) continue
      const text = await fetchText(origin + dataPath).catch(() => null)
      if (!text) continue
      fs.writeFileSync(file, text)
      log(`page data ${key}`)
    }
    try { cms.set(key, fromGatsby(readJson(file))) } catch {}
  }
  return cms
}

/**
 * @param {string} out a crawl folder after extract
 * @param {{ kinds?: string[], allowPrivate?: boolean, budgetMs?: number, log?: (s: string) => void }} opts
 */
export async function content(out, { kinds = ['news'], allowPrivate = false, budgetMs = 5 * 60_000, log = () => {} } = {}) {
  const extracted = readJson(path.join(out, 'extract.json'))
  const inventory = readJson(path.join(out, 'inventory.json'))
  const origin = new URL(inventory.source).origin
  // A Gatsby site: its home page has Gatsby's root element.
  const home = inventory.pages.find((p) => p.status === 200 && p.file && trimPath(new URL(p.url).pathname) === '/')
  const gatsby = home && /id="___gatsby"/.test(fs.readFileSync(path.join(out, home.file), 'utf8'))
  const cms = gatsby ? await gatsbyData(out, origin, extracted.pages, { allowPrivate, log, budgetMs }) : new Map()
  const model = { ...contentModel(extracted.pages, cms, { kinds }), source: inventory.source, ...(cms.size ? { cms: `Gatsby page data, ${cms.size} pages` } : {}), analysedAt: new Date().toISOString() }
  fs.writeFileSync(path.join(out, 'content.json'), JSON.stringify(model, null, 2))
  fs.writeFileSync(path.join(out, 'content.md'), contentReport(model))
  return model
}
