// Templates: the page layouts an old site reuses. extract.js fingerprints each page's structure;
// this names each group of pages with the same fingerprint (its role and where its pages live),
// and turns a mapped example page into a page template («Sidemal») with example text, so editors
// can start new pages with the same sections after the move.

// A first path segment that is a language, not a page: /en is the English home page.
const LANGUAGE_ROOT = new Set(['no', 'nb', 'nn', 'en', 'sv', 'da', 'de', 'fi', 'fr', 'es', 'it', 'nl', 'pl'])
const LABEL = { home: 'Home', article: 'Article', page: 'Page' }

const segments = (p) => String(p ?? '/').split('/').filter(Boolean)

/** A page's role for naming its template: the home page (of a language), an article, or a page. */
export function pageRole(p) {
  const segs = segments(p.path)
  if (!segs.length || (segs.length === 1 && LANGUAGE_ROOT.has(segs[0].toLowerCase()))) return 'home'
  return p.article ? 'article' : 'page'
}

/**
 * Where a template's pages live: one page's path, the folder they share («/nyheter/*»), the folder
 * most of them are in («/news/* and others»), or none.
 */
function pathPattern(paths) {
  if (paths.length === 1) return paths[0]
  const lists = paths.map(segments)
  const common = []
  for (let i = 0; lists.every((l) => l.length > i && l[i] === lists[0][i]); i++) common.push(lists[0][i])
  if (common.length) return `/${common.join('/')}/*`
  const firsts = new Map()
  for (const l of lists) if (l.length) firsts.set(l[0], (firsts.get(l[0]) ?? 0) + 1)
  const [top, n] = [...firsts].sort((a, b) => b[1] - a[1])[0] ?? []
  return n * 2 > paths.length ? `/${top}/* and others` : null
}

/**
 * Templates from extracted pages ({ url, path, article?, template, outline? }), most used first:
 * { id, name, role, where?, count, examples, outline }. The role is the one most of its pages have.
 */
export function describeTemplates(pages) {
  const names = new Map()
  /** Two templates can live in the same places: the second gets «2» after its name, and so on. */
  const unique = (name) => { const n = (names.get(name) ?? 0) + 1; names.set(name, n); return n === 1 ? name : `${name} ${n}` }
  const groups = new Map()
  for (const p of pages) {
    const g = groups.get(p.template) ?? { id: p.template, pages: [] }
    g.pages.push(p)
    groups.set(p.template, g)
  }
  return [...groups.values()]
    .map(({ id, pages: list }) => {
      const roles = new Map()
      for (const p of list) roles.set(pageRole(p), (roles.get(pageRole(p)) ?? 0) + 1)
      const role = [...roles].sort((a, b) => b[1] - a[1])[0][0]
      const where = pathPattern(list.map((p) => p.path))
      const name = role === 'home' && list.length === 1 ? LABEL.home : `${LABEL[role]} (${where ?? 'various places'})`
      return { id, name, role, ...(where ? { where } : {}), count: list.length, examples: list.slice(0, 3).map((p) => p.url), outline: list[0].outline ?? [] }
    })
    .sort((a, b) => b.count - a.count)
    .map((t) => ({ ...t, name: unique(t.name) }))
}

// Text fields that keep their value in a page template: addresses, ids and settings, not words.
const KEEP = /^(id|blockName|anchor|styleClass|type|url|embedUrl|mapUrl|email|phone)$/
const EXAMPLE = { no: 'Eksempeltekst', nb: 'Eksempeltekst', nn: 'Eksempeltekst' }
/** The example text for a language: the launch check flags it on a published page. */
export const exampleText = (locale) => EXAMPLE[locale] ?? 'Example text'

/**
 * A plan layout with every text replaced by example text, and options, images, links and refs
 * kept, so the sections and their settings stay and no words of the old page do. Which values are
 * text comes from blocks.schema.json: a string field without a fixed list of values.
 */
export function exampleLayout(layout, blocksSchema, locale) {
  const defs = blocksSchema?.definitions ?? {}
  const byType = new Map(Object.values(defs).filter((d) => d?.properties?.blockType?.const).map((d) => [d.properties.blockType.const, d]))
  const text = exampleText(locale)
  const resolve = (s) => (s?.$ref ? defs[s.$ref.split('/').pop()] : s)
  const walk = (value, schema, key) => {
    if (Array.isArray(value)) return value.map((v) => walk(v, resolve(schema)?.items, key))
    if (value && typeof value === 'object') {
      if ('$html' in value) return { $html: `<p>${text}</p>` }
      const s = value.blockType ? byType.get(value.blockType) : resolve(schema)
      if (!s?.properties) return value
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, s.properties[k], k)]))
    }
    const s = resolve(schema)
    const isText = typeof value === 'string' && [s?.type].flat().includes('string') && !s.enum && s.const === undefined && !KEEP.test(key)
    return isText ? text : value
  }
  return walk(layout, null, '')
}
