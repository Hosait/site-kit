#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

import { assess } from '../src/assess.js'
import { compare } from '../src/compare.js'
import { content } from '../src/content.js'
import { crawl } from '../src/crawl.js'
import { assessedScope, crawlGate } from '../src/gate.js'
import { extract } from '../src/extract.js'
import { guide } from '../src/guide.js'
import { learn, send } from '../src/learn.js'
import { report } from '../src/report.js'
import { map } from '../src/map.js'
import { qc } from '../src/qc.js'
import { makeScope } from '../src/scope.js'
import { style } from '../src/style.js'
import { theme } from '../src/theme.js'

const HELP = `site-builder <command> [options]

  assess <url>  Check first whether the site fits a Site Kit rebuild: green, yellow or red
                (writes assess.json and assess.md; exits 3 when the site is red, so do not build it)
  crawl <url>   Read the site politely and cache its pages (robots.txt, same site, max 500 pages).
                Starts only after an assess of the same site that is not red; after yellow,
                with --accepted-scope
  extract       Pull pages, navigation, footer, images and templates out of the cached pages
  theme         Draft site/theme.json colours, fonts and logo from the site's CSS
  content       What the content is before map: each page's type (articles, stories, pages, tag
                lists) and date, and the people, from the CMS's own page data where the site
                publishes it (Gatsby) and the pages; writes content.json and content.md to check
  map           Write a first site plan by rules (seed/site-plan.draft.json) and a todo list for
                what the rules could not place (map.json, map.html); run it in a Site Kit repository
  style         Measure the site's look in a browser (type, containers, spacing, buttons, cards,
                links) and add Site Kit theme tokens to theme.draft.json; writes style.json
  guide         The design manual from theme.draft.json and style.json, without the network: colours
                as painted, fonts, type scale, spacing grid, layout, components and rules
                (writes design-guide.json; style writes it too; map puts it in the plan)
  report        Write report.md: technology, tracking, templates, quick checks, enhancements
  compare       Check every old URL and document on the new site and take old/new screenshots side by side
  qc            The parity gate: every old page's text, headings, images, links and meta on the new
                site, the menu, footer and counts, old/new screenshots scored pixel by pixel, and the
                new pages' accessibility (writes qc.json, qc.md, qc.html; exits 1 unless it passes).
                Run it again in the same folder: screenshots that cannot have changed are kept
                (qc.cache.json), so each round takes only what did
  learn         The move report for Hosait: where Site Kit fell short on this site (open and accepted qc
                differences, gaps, sections the map rules got wrong, the site's own CSS and blocks).
                Writes learn.json and learn.md; with --send, posts learn.json to Hosait, only when
                intake.json holds the customer's yes ("kitReport": true)

Exit codes: 0 done (assess: green or yellow), 3 do not build (assess found the site red, or
crawl refused to start), 2 usage error, 1 other error.

Options:
  --out <dir>        Working folder (default .site-builder/<host> for assess and crawl, required otherwise)
  --max <n>          Page cap for crawl (default 500)
  --max-pages <n>    Page cap for assess (default 40)
  --budget <min>     Time budget in minutes (crawl 15, assess 3, compare 10, qc 20, style 5 by default); then it writes what it has
  --accepted-scope   For crawl after a yellow assess, once the customer has accepted its scope
  --exclude <path>   For assess: leave this content part out of the move, such as /intranett (repeat
                     for more); crawl leaves out the same, from assess.json
  --new <url>        The new site's address, for compare and qc
  --plan <file>      For map: where the plan goes (default seed/site-plan.draft.json)
  --schema-dir <dir> For map: the kit's schema folder (default schema)
  --default-locale   For map: the site's default language (default: the first in the plan schema)
  --all-pages        For qc: screenshot every page, not the home page and 3 per template
  --max-shots <n>    For qc: at most this many pages screenshotted (default 40, none with --all-pages)
  --fresh            For qc: take every screenshot again, none from earlier rounds
  --triage           For qc: Claude names what kind of difference each failing screenshot shows
                     (at most 20 a run; needs \`ant auth login\` or ANTHROPIC_API_KEY, and costs a little)
  --triage-model <m> For qc --triage: the Claude model (default claude-haiku-5-5), or ollama:<model>
                     for a local model through Ollama (OLLAMA_HOST; free, and nothing leaves the machine)
  --repo <dir>       For learn: the Site Kit repository of the site (default .)
  --send             For learn: send the report to Hosait (needs the customer's yes in intake.json)
  --to <url>         For learn --send: the collector's address
  --allow-private    Allow private and local addresses (for testing and intranet sites; compare and qc: the new site only; style: the site it reads)
`

const args = process.argv.slice(2)
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1] }
const has = (name) => args.includes(name)
const all = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []))
const [cmd, target] = args
const usage = (msg) => { if (msg) console.error(msg); console.log(HELP); process.exit(2) }
const positive = (name, fallback, whole = false) => {
  const v = flag(name)
  if (v === undefined) return fallback
  if (!(whole ? /^\d+$/ : /^\d+(\.\d+)?$/).test(v) || !(Number(v) > 0)) usage(`${name} needs a positive ${whole ? 'whole ' : ''}number`)
  return Number(v)
}
const isHttp = (s) => { try { return /^https?:$/.test(new URL(s).protocol) } catch { return false } }

try {
  if (cmd === 'assess') {
    if (!target || target.startsWith('--')) usage('assess needs a URL')
    let scope
    try {
      const exclude = all('--exclude')
      if (exclude.some((v) => v === undefined || v.startsWith('--'))) throw new Error('--exclude needs a path on the site, such as /intranett')
      scope = makeScope({ exclude })
    } catch (e) { usage(e.message) }
    const out = flag('--out') ?? path.join('.site-builder', new URL(target).hostname)
    const r = await assess(target, { out, maxPages: positive('--max-pages', 40, true), budgetMs: positive('--budget', 3) * 60_000, allowPrivate: has('--allow-private'), scope, log: (s) => console.log(s) })
    console.log(`
${r.class.toUpperCase()}: ${r.counts.pagesRead} pages read → ${path.join(out, 'assess.md')}`)
    for (const reason of r.reasons) console.log(`- ${reason.class}: ${reason.text}`)
    for (const n of r.notes) console.log('note: ' + n)
    if (r.class === 'red') process.exitCode = 3
  } else if (cmd === 'crawl') {
    if (!target || target.startsWith('--')) usage('crawl needs a URL')
    if (has('--exclude')) usage('crawl uses the limits in assess.json: set them on assess (--exclude) and run it again')
    const out = flag('--out') ?? path.join('.site-builder', new URL(target).hostname)
    const maxPages = positive('--max', 500, true)
    const budgetMs = positive('--budget', 15) * 60_000
    const refused = crawlGate(out, target, has('--accepted-scope'))
    if (refused) { console.error(refused); process.exit(3) }
    const inv = await crawl(target, { out, maxPages, budgetMs, allowPrivate: has('--allow-private'), scope: assessedScope(out), log: (s) => console.log(s) })
    console.log(`\n${inv.pages.length} pages, ${inv.media.length} images, ${inv.documents.length} documents → ${out}`)
    for (const n of inv.notes) console.log('note: ' + n)
  } else if (cmd === 'extract' || cmd === 'theme' || cmd === 'report') {
    const out = flag('--out')
    if (!out || !fs.existsSync(path.join(out, 'inventory.json'))) usage(`${cmd} needs --out <dir> pointing at a crawl folder`)
    if (cmd === 'extract') { const m = extract(out); console.log(`${m.pages.length} pages, ${m.templates.length} templates → ${path.join(out, 'extract.json')}`) }
    if (cmd === 'theme') { const t = await theme(out, { allowPrivate: has('--allow-private') }); console.log(JSON.stringify(t.theme.colors)); for (const n of t.notes) console.log('note: ' + n) }
    if (cmd === 'report') { report(out); console.log(`→ ${path.join(out, 'report.md')}`) }
  } else if (cmd === 'content') {
    const out = flag('--out')
    if (!out || !fs.existsSync(path.join(out, 'extract.json'))) usage('content needs --out <dir> pointing at a crawl folder after extract')
    const schemaFile = path.join(flag('--schema-dir') ?? 'schema', 'site-plan.schema.json')
    const kinds = fs.existsSync(schemaFile) ? JSON.parse(fs.readFileSync(schemaFile, 'utf8')).properties?.articles?.items?.properties?.kind?.enum : undefined
    const m = await content(out, { kinds, allowPrivate: has('--allow-private'), budgetMs: positive('--budget', 5) * 60_000, log: (s) => console.log(s) })
    for (const t of m.types.filter((t) => t.count >= 2 || t.target !== 'page')) console.log(`${String(t.count).padStart(4)}  ${t.target.padEnd(8)} ${t.kind ?? ''}  ${t.id}  ${t.prefix}`)
    console.log(`${m.people?.length ?? 0} people. → ${path.join(out, 'content.md')} (check it, then map)`)
  } else if (cmd === 'map') {
    const out = flag('--out')
    if (!out || !fs.existsSync(path.join(out, 'extract.json'))) usage('map needs --out <dir> pointing at a crawl folder after extract')
    const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : usage(`map needs ${f}: run it in a Site Kit repository (or pass --schema-dir)`))
    const dir = flag('--schema-dir') ?? 'schema'
    const r = map(out, { planFile: flag('--plan') ?? path.join('seed', 'site-plan.draft.json'), blocksSchema: read(path.join(dir, 'blocks.schema.json')), planSchema: read(path.join(dir, 'site-plan.schema.json')), defaultLocale: flag('--default-locale'), log: (s) => console.log(s) })
    console.log(`\n${r.summary.pages} pages, ${r.summary.sections} sections, ${r.summary.media} images; ${r.summary.todo} to do, ${r.summary.gaps} gaps.`)
    console.log(`→ ${r.planFile}, ${path.join(out, 'map.html')}`)
  } else if (cmd === 'style') {
    const out = flag('--out')
    if (!out || !fs.existsSync(path.join(out, 'inventory.json'))) usage('style needs --out <dir> pointing at a crawl folder')
    const r = await style(out, { allowPrivate: has('--allow-private'), budgetMs: positive('--budget', 5) * 60_000, log: (s) => console.log(s) })
    console.log(JSON.stringify(r.tokens))
    for (const n of r.notes) console.log('note: ' + n)
    console.log(`→ ${path.join(out, 'theme.draft.json')} and style.json`)
  } else if (cmd === 'guide') {
    const out = flag('--out')
    if (!out || !fs.existsSync(path.join(out, 'theme.draft.json'))) usage('guide needs --out <dir> pointing at a crawl folder after theme (and style)')
    const g = guide(out)
    console.log(`${g.palette.length} colours, ${Object.keys(g.fonts).length} fonts, ${g.rules.length} rules.`)
    for (const n of g.notes) console.log('note: ' + n)
    console.log(`→ ${path.join(out, 'design-guide.json')}`)
  } else if (cmd === 'compare') {
    const out = flag('--out')
    const newBase = flag('--new')
    if (!out || !fs.existsSync(path.join(out, 'urls.json'))) usage('compare needs --out <dir> pointing at a crawl folder')
    if (!isHttp(newBase)) usage('compare needs --new <http(s) address of the new site>')
    const r = await compare(out, { newBase, allowPrivate: has('--allow-private'), budgetMs: positive('--budget', 10) * 60_000, log: (s) => console.log(s) })
    const fail = r.results.filter((x) => !x.ok).length
    const docFail = r.documents.filter((x) => !x.ok).length
    console.log(`\n${r.results.length} old addresses checked: ${r.results.length - fail} OK, ${fail} fail.`)
    if (r.documents.length) console.log(`${r.documents.length} old documents checked: ${r.documents.length - docFail} OK, ${docFail} fail.`)
    for (const n of r.notes) console.log('note: ' + n)
    console.log(`→ ${path.join(out, 'compare.md')}`)
    if (fail || docFail) process.exit(1)
  } else if (cmd === 'qc') {
    const out = flag('--out')
    const newBase = flag('--new')
    if (!out || !fs.existsSync(path.join(out, 'extract.json'))) usage('qc needs --out <dir> pointing at a crawl folder after extract')
    if (!isHttp(newBase)) usage('qc needs --new <http(s) address of the new site>')
    const triage = has('--triage') ? { model: flag('--triage-model') } : null
    if (triage && has('--triage-model') && !/^(claude-[a-z0-9.-]+|ollama:[\w.:/-]+)$/.test(triage.model ?? '')) usage('--triage-model needs a Claude model id, such as claude-haiku-5-5, or ollama:<model> for a local one')
    const r = await qc(out, { newBase, allowPrivate: has('--allow-private'), allPages: has('--all-pages'), maxShots: positive('--max-shots', has('--all-pages') ? Infinity : 40, true), budgetMs: positive('--budget', 20) * 60_000, fresh: has('--fresh'), triage, log: (s) => console.log(s) })
    console.log(`\n${r.pass ? 'PASSED' : 'NOT PASSED'}: ${r.summary.passing} of ${r.summary.pages} pages pass; ${r.summary.screenshotted} compared pixel by pixel.`)
    for (const n of r.notes) console.log('note: ' + n)
    console.log(`→ ${path.join(out, 'qc.md')}`)
    if (!r.pass) process.exit(1)
  } else if (cmd === 'learn') {
    const out = flag('--out')
    if (!out || !fs.existsSync(out)) usage('learn needs --out <dir> pointing at the move folder')
    const to = flag('--to')
    if (to !== undefined && !isHttp(to)) usage('--to needs the http(s) address of the collector')
    const r = learn(out, { repo: flag('--repo') ?? '.' })
    for (const n of r.notes) console.log('note: ' + n)
    console.log(`→ ${path.join(out, 'learn.md')} (show it to the customer) and learn.json`)
    if (has('--send')) {
      await send(out, { ...(to ? { to } : {}), allowPrivate: has('--allow-private') })
      console.log('Sent to Hosait.')
    }
  } else usage(cmd && cmd !== '--help' ? `unknown command: ${cmd}` : undefined)
} catch (e) {
  console.error(e.code === 'EPRIVATE' ? `${e.message}. Use --allow-private only for your own local or intranet sites.` : e.message)
  process.exit(1)
}
