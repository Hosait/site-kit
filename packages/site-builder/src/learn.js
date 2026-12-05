// learn: the move report for Hosait, so Site Kit learns from every move. It gathers where the kit
// fell short on this site: the qc problems still open (design differences name the theme token
// that would fix them), the differences the customer accepted, the plan's gaps, the sections the
// map rules placed with low confidence or that were changed by hand, the site's own CSS and custom
// blocks, and how many qc rounds each kind of problem took. Writes learn.json (sent only with the
// customer's yes, given at intake as `kitReport`) and learn.md (for the user to read first).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { post } from './net.js'

export const REPORT_VERSION = 1
/** Where reports go. Empty until Hosait's collector site is chosen; until then --send needs --to. */
export const COLLECTOR_URL = ''
export const MAX_SAMPLE = 20 * 1024
export const MAX_SAMPLES = 1.5 * 1024 * 1024
export const MAX_REPORT = 2 * 1024 * 1024
const MAX_CSS = 50 * 1024
const MAX_EXAMPLES = 5

const readJson = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null)
const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null)

/** The theme token a qc design difference names: the last «(…)» of its text. */
export const tokenOf = (detail) => /\(([^()]+)\)\s*$/.exec(String(detail))?.[1] ?? null

/** The properties (with counts) and selectors a style sheet uses. */
export function cssSummary(css) {
  const clean = String(css).replace(/\/\*[\s\S]*?\*\//g, '')
  const properties = {}
  const selectors = new Set()
  for (const [, sel, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const s = sel.trim()
    if (s && !s.startsWith('@')) for (const one of s.split(',')) selectors.add(one.trim().replace(/\s+/g, ' '))
    for (const [, prop] of body.matchAll(/(?:^|;)\s*(-?-?[a-zA-Z][\w-]*)\s*:/g)) {
      const p = prop.startsWith('--') ? '--*' : prop.toLowerCase()
      properties[p] = (properties[p] ?? 0) + 1
    }
  }
  return { properties, selectors: [...selectors].slice(0, 300) }
}

/** The dotted keys a theme sets (lists count as one value). */
export function themeKeys(theme, prefix = '') {
  if (!theme || typeof theme !== 'object' || Array.isArray(theme)) return prefix ? [prefix] : []
  return Object.entries(theme).flatMap(([k, v]) => themeKeys(v, prefix ? `${prefix}.${k}` : k))
}

/** What changed between two lists of block types: the ones left out of the longest common run, on each side. */
export function layoutDiff(a, b) {
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const removed = []
  const added = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++ } else if (t[i + 1][j] >= t[i][j + 1]) removed.push(a[i++]); else added.push(b[j++])
  }
  return { removed: [...removed, ...a.slice(i)], added: [...added, ...b.slice(j)] }
}

/** Groups problems by kind: how many, on how many pages, and a few examples. */
function openProblems(qc) {
  const kinds = new Map()
  const add = (page, x) => {
    if (x.accepted || x.kind === 'design') return
    const k = kinds.get(x.kind) ?? { kind: x.kind, count: 0, pages: new Set(), examples: [] }
    k.count++
    k.pages.add(page)
    if (k.examples.length < MAX_EXAMPLES) k.examples.push({ page, detail: x.detail })
    kinds.set(x.kind, k)
  }
  for (const p of qc?.pages ?? []) for (const x of p.problems ?? []) add(p.path, x)
  for (const x of qc?.site?.problems ?? []) add('*', x)
  return [...kinds.values()].map((k) => ({ ...k, pages: k.pages.size })).sort((a, b) => b.count - a.count)
}

/** Accepted differences grouped by kind and reason. */
function acceptedDifferences(qc) {
  const groups = new Map()
  const all = [...(qc?.pages ?? []).flatMap((p) => (p.problems ?? []).map((x) => ({ ...x, page: p.path }))), ...(qc?.site?.problems ?? []).map((x) => ({ ...x, page: '*' }))]
  for (const x of all.filter((y) => y.accepted)) {
    const key = `${x.kind}\n${x.accepted}`
    const g = groups.get(key) ?? { kind: x.kind, reason: x.accepted, pages: 0, examples: [] }
    g.pages++
    if (g.examples.length < 3) g.examples.push(x.page)
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => b.pages - a.pages)
}

/** The block types of each plan page, by ref and language. */
const layoutsOf = (plan) => new Map((plan?.pages ?? []).map((p) => [p.ref, Object.fromEntries(Object.entries(p.layout ?? {}).map(([l, list]) => [l, (list ?? []).map((b) => b.blockType)]))]))

/** The kit's version as far as the repository says: package version, and the last commit and its date. */
function kitVersion(repo) {
  const pkg = readJson(path.join(repo, 'package.json'))
  let commit = null
  try { commit = execFileSync('git', ['-C', repo, 'log', '-1', '--format=%H %cI'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null } catch {}
  return { name: pkg?.name ?? null, version: pkg?.version ?? null, commit: commit?.split(' ')[0] ?? null, committedAt: commit?.split(' ')[1] ?? null }
}

/** Builds the report from a move's working folder (`out`) and its Site Kit repository (`repo`). */
export function buildReport(out, { repo = '.' } = {}) {
  const inventory = readJson(path.join(out, 'inventory.json'))
  const extracted = readJson(path.join(out, 'extract.json'))
  const assessed = readJson(path.join(out, 'assess.json'))
  const qc = readJson(path.join(out, 'qc.json'))
  const mapped = readJson(path.join(out, 'map.json'))
  const plan = readJson(path.join(repo, 'seed', 'site-plan.json'))
  if (!inventory && !qc) throw new Error(`${out} is not a move folder: no inventory.json or qc.json`)
  const source = inventory?.source ?? extracted?.source ?? null
  const notes = []
  if (!qc) notes.push('qc has not run: the report has no qc results.')
  if (!plan) notes.push('No seed/site-plan.json in the repository: no gaps or final layouts.')

  // Samples: the HTML of sections and pages the kit did not handle, up to the caps.
  let budget = MAX_SAMPLES
  let cut = false
  const sample = (html) => {
    if (!html) return undefined
    const s = String(html).slice(0, MAX_SAMPLE)
    if (s.length > budget) { cut = true; return undefined }
    budget -= s.length
    return s
  }

  const history = (readText(path.join(out, 'qc.history.jsonl')) ?? '').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
  const open = openProblems(qc)
  const failing = new Set((qc?.pages ?? []).filter((p) => (p.problems ?? []).some((x) => !x.accepted)).map((p) => p.path))
  const pageSamples = (extracted?.pages ?? []).filter((p) => failing.has(p.path)).map((p) => ({ page: p.path, template: p.template, html: sample(p.mainHtml) })).filter((s) => s.html)

  // The map rules against the final plan: low-confidence sections, and layouts changed by hand.
  const final = layoutsOf(plan)
  const lowConfidence = (mapped?.todo ?? []).filter((x) => x.kind === 'section').map((x) => ({ page: x.page, section: x.section, block: x.block, confidence: x.confidence, why: x.detail, html: sample(x.html) }))
  const changed = []
  for (const d of mapped?.layouts ?? []) {
    for (const [locale, blocks] of Object.entries(d.blocks ?? {})) {
      const now = final.get(d.ref)?.[locale]
      if (!now) continue
      const diff = layoutDiff(blocks, now)
      if (diff.removed.length || diff.added.length) changed.push({ ref: d.ref, path: d.path, locale, ...diff })
    }
  }
  if (!mapped && plan) notes.push('map has not run (or its map.json is gone): no comparison of the rules with the final plan.')

  const css = readText(path.join(repo, 'site', 'styles.css')) ?? ''
  const customConfigs = readText(path.join(repo, 'site', 'blocks', 'custom', 'configs.ts')) ?? ''
  const theme = readJson(path.join(repo, 'site', 'theme.json'))

  const report = {
    version: REPORT_VERSION,
    createdAt: new Date().toISOString(),
    kit: kitVersion(repo),
    site: { source, host: source ? new URL(source).host : null, newBase: qc?.newBase ?? null, pages: extracted?.pages?.length ?? null, templates: extracted?.templates?.length ?? null },
    assess: assessed ? { class: assessed.class ?? null, reasons: (assessed.reasons ?? []).map((r) => `${r.class}: ${r.text}`) } : null,
    qc: qc ? {
      checkedAt: qc.checkedAt, pass: qc.pass, complete: qc.complete, summary: qc.summary, thresholds: qc.thresholds,
      open,
      design: (qc.site?.problems ?? []).filter((x) => x.kind === 'design').map((x) => ({ detail: x.detail, token: tokenOf(x.detail), accepted: x.accepted ?? null })),
      accepted: acceptedDifferences(qc),
      rounds: history.map((h) => ({ checkedAt: h.checkedAt, pass: h.pass, passing: h.summary?.passing, pages: h.summary?.pages, open: h.open })),
    } : null,
    gaps: (plan?.gaps ?? []).map((g) => ({ sourceUrl: g.sourceUrl, section: g.section, reason: g.reason })),
    map: { lowConfidence, changed },
    css: { bytes: Buffer.byteLength(css), ...cssSummary(css), text: css.slice(0, MAX_CSS) },
    customBlocks: [...customConfigs.matchAll(/slug:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]),
    theme: { keys: themeKeys(theme) },
    samples: pageSamples,
    notes,
  }
  if (cut) notes.push(`Some samples were left out: the report keeps at most ${MAX_SAMPLES / 1024 / 1024} MB of HTML.`)
  return report
}

/** learn.md: what the report holds, for the user to read before it is sent. */
export function learnMarkdown(r) {
  const out = [`# Move report for ${r.site.host ?? 'this site'}`, '', 'What this move shows about Site Kit. It goes to Hosait only with the customer\'s yes (`kitReport`), and holds the old site\'s address and the HTML of the sections and pages below.', '']
  if (r.qc) {
    out.push(`## qc`, '', `${r.qc.pass ? 'Passed' : 'Not passed'}: ${r.qc.summary?.passing} of ${r.qc.summary?.pages} pages, after ${r.qc.rounds.length || 'an unknown number of'} rounds.`, '')
    for (const k of r.qc.open) out.push(`- Open, ${k.kind}: ${k.count} on ${k.pages} pages (e.g. ${k.examples[0]?.page}: ${k.examples[0]?.detail})`)
    for (const d of r.qc.design.filter((x) => !x.accepted)) out.push(`- Design: ${d.detail}`)
    for (const a of r.qc.accepted) out.push(`- Accepted, ${a.kind} on ${a.pages} pages: ${a.reason}`)
    out.push('')
  }
  if (r.gaps.length) out.push('## Gaps', '', ...r.gaps.map((g) => `- ${g.sourceUrl} ${g.section}: ${g.reason}`), '')
  if (r.map.lowConfidence.length || r.map.changed.length) {
    out.push('## Map rules', '')
    for (const x of r.map.lowConfidence) out.push(`- Unsure: ${x.page} section ${x.section} → ${x.block} (${Math.round(x.confidence * 100)} %)`)
    for (const c of r.map.changed) out.push(`- Changed by hand: ${c.path} (${c.locale}): ${c.removed.join(', ') || '–'} → ${c.added.join(', ') || '–'}`)
    out.push('')
  }
  const props = Object.entries(r.css.properties).sort((a, b) => b[1] - a[1]).slice(0, 12)
  out.push('## The site\'s own CSS and blocks', '', `site/styles.css: ${r.css.bytes} bytes, ${r.css.selectors.length} selectors${props.length ? `; most used: ${props.map(([p, n]) => `${p} (${n})`).join(', ')}` : ''}.`)
  out.push(`Custom blocks: ${r.customBlocks.join(', ') || 'none'}.`, '')
  out.push(`## Samples`, '', `${r.samples.length} pages and ${r.map.lowConfidence.filter((x) => x.html).length} sections as HTML.`, '')
  if (r.notes.length) out.push('## Notes', '', ...r.notes.map((n) => `- ${n}`), '')
  return out.join('\n')
}

/** Writes learn.json and learn.md to the move folder. */
export function learn(out, { repo = '.' } = {}) {
  const report = buildReport(out, { repo })
  let json = JSON.stringify(report)
  if (Buffer.byteLength(json) > MAX_REPORT) {
    report.samples = []
    for (const x of report.map.lowConfidence) delete x.html
    report.notes.push('All samples were left out: the report was over 2 MB.')
    json = JSON.stringify(report)
  }
  fs.writeFileSync(path.join(out, 'learn.json'), json)
  fs.writeFileSync(path.join(out, 'learn.md'), learnMarkdown(report))
  return report
}

/** The customer's answer to `kitReport`, from intake.json: only `true` allows sending. */
export function consented(out) {
  return readJson(path.join(out, 'intake.json'))?.answers?.kitReport === true
}

/** Sends learn.json to Hosait's collector, only with the customer's yes. */
export async function send(out, { to = COLLECTOR_URL, allowPrivate = false, postJson = post } = {}) {
  if (!consented(out)) throw new Error('The customer has not agreed to send the move report: intake.json needs "kitReport": true under answers. Ask them first; never answer for them.')
  if (!to) throw new Error('No collector address yet: pass --to <https address of Hosait\'s collector>.')
  const file = path.join(out, 'learn.json')
  if (!fs.existsSync(file)) throw new Error('No learn.json: run learn first.')
  const body = fs.readFileSync(file)
  if (body.length > MAX_REPORT) throw new Error('learn.json is over 2 MB: run learn again.')
  const r = await postJson(to, body, { allowPrivate, contentType: 'application/json', accept: 'application/json' })
  if (r.status !== 201 && r.status !== 200) throw new Error(`The collector answered ${r.status}: ${r.body.toString('utf8').slice(0, 300)}`)
  return r
}
