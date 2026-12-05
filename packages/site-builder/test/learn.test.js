import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { buildReport, consented, cssSummary, layoutDiff, learn, MAX_SAMPLE, MAX_SAMPLES, send, themeKeys, tokenOf } from '../src/learn.js'
import { post } from '../src/net.js'

const OLD = 'https://old.example'
const write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data)) }

/** A move: the working folder (out) and the site's repository (repo), with every file learn reads. */
function move({ pages, intake } = {}) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-'))
  const out = path.join(repo, '.site-builder', 'old.example')
  const extracted = pages ?? [
    { url: OLD + '/', path: '/', template: 't1', mainHtml: '<main><h1>Home</h1></main>' },
    { url: OLD + '/about', path: '/about', template: 't2', mainHtml: '<main><div class="timeline">1999</div></main>' },
  ]
  write(path.join(out, 'inventory.json'), { version: 1, source: OLD + '/', pages: [], documents: [], media: [] })
  write(path.join(out, 'extract.json'), { version: 1, source: OLD + '/', pages: extracted, templates: [{ id: 't1' }, { id: 't2' }] })
  write(path.join(out, 'assess.json'), { class: 'green', reasons: [{ class: 'green', text: 'a simple content site' }] })
  write(path.join(out, 'qc.json'), {
    newBase: 'https://new.example', checkedAt: '2026-12-05T10:00:00Z', pass: false, complete: true, thresholds: { text: 0.98 },
    summary: { pages: 2, passing: 1, screenshotted: 2 },
    site: { problems: [
      { kind: 'design', detail: 'h2: 32 px on the old site, 24 px on the new (typography.h2.size)' },
      { kind: 'design', detail: 'motion: fade on the old site, none on the new (motion)', accepted: 'The customer wants no motion.' },
      { kind: 'nav', detail: 'menu items not found: Investors' },
    ] },
    pages: [
      { path: '/', problems: [] },
      { path: '/about', problems: [{ kind: 'visual-desktop', detail: '80 % of the pixels match' }, { kind: 'text', detail: '90 % of the words match', accepted: 'The old timeline is now a list.' }] },
    ],
  })
  write(path.join(out, 'qc.history.jsonl'), [
    { checkedAt: '2026-12-01T10:00:00Z', pass: false, summary: { pages: 2, passing: 0 }, open: { text: 2, nav: 1 } },
    { checkedAt: '2026-12-05T10:00:00Z', pass: false, summary: { pages: 2, passing: 1 }, open: { nav: 1 } },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n')
  write(path.join(out, 'map.json'), {
    todo: [{ page: '/about', kind: 'section', section: 1, block: 'content', confidence: 0.4, detail: 'no rule matched a timeline', html: '<div class="timeline">1999</div>' }, { page: '/', kind: 'svg', detail: 'x.svg' }],
    layouts: [{ ref: 'home', path: '/', blocks: { no: ['hero', 'content'] } }, { ref: 'about', path: '/about', blocks: { no: ['content'] } }],
  })
  write(path.join(repo, 'seed', 'site-plan.json'), {
    pages: [{ ref: 'home', layout: { no: [{ blockType: 'hero' }, { blockType: 'content' }] } }, { ref: 'about', layout: { no: [{ blockType: 'timeline' }] } }],
    gaps: [{ sourceUrl: OLD + '/about', section: 'section 1 (div)', reason: 'No timeline block in the kit' }],
  })
  write(path.join(repo, 'site', 'styles.css'), '/* own */ .site-timeline li { border-left: 2px solid; padding-left: 1rem } @media (min-width: 40rem) { .site-hero h1 { letter-spacing: .02em; --x: 1 } }')
  write(path.join(repo, 'site', 'blocks', 'custom', 'configs.ts'), "export const custom = [{ slug: 'timeline', fields: [] }]")
  write(path.join(repo, 'site', 'theme.json'), { colors: { primary: '#123' }, typography: { h2: { size: '2rem' } }, fonts: ['a', 'b'] })
  write(path.join(repo, 'package.json'), { name: 'site-kit', version: '1.0.0' })
  if (intake) write(path.join(out, 'intake.json'), { version: 1, answers: intake })
  return { repo, out }
}

test('tokenOf takes the token a design difference names', () => {
  assert.equal(tokenOf('h2: 32 px on the old site, 24 px on the new (typography.h2.size)'), 'typography.h2.size')
  assert.equal(tokenOf('no token here'), null)
})

test('cssSummary counts properties and lists selectors, inside media queries too', () => {
  const s = cssSummary('/* a { color: red } */ .a, .b { color: red; margin: 0 } @media (x) { .c  span { color: blue; --y: 1 } }')
  assert.deepEqual(s.properties, { color: 2, margin: 1, '--*': 1 })
  assert.deepEqual(s.selectors, ['.a', '.b', '.c span'])
})

test('themeKeys lists the dotted keys a theme sets', () => {
  assert.deepEqual(themeKeys({ colors: { primary: '#1' }, fonts: ['a'] }), ['colors.primary', 'fonts'])
})

test('layoutDiff names what was taken out and put in', () => {
  assert.deepEqual(layoutDiff(['hero', 'content', 'cards'], ['hero', 'columns', 'cards']), { removed: ['content'], added: ['columns'] })
  assert.deepEqual(layoutDiff(['a'], ['a']), { removed: [], added: [] })
})

test('the report holds where the kit fell short', () => {
  const { repo, out } = move()
  const r = buildReport(out, { repo })
  assert.equal(r.site.host, 'old.example')
  assert.equal(r.kit.version, '1.0.0')
  assert.equal(r.assess.class, 'green')
  assert.deepEqual(r.qc.open.map((k) => [k.kind, k.count]), [['visual-desktop', 1], ['nav', 1]])
  assert.deepEqual(r.qc.design.map((d) => [d.token, d.accepted]), [['typography.h2.size', null], ['motion', 'The customer wants no motion.']])
  assert.deepEqual(r.qc.accepted.map((a) => [a.kind, a.reason, a.pages]), [['text', 'The old timeline is now a list.', 1], ['design', 'The customer wants no motion.', 1]])
  assert.equal(r.qc.rounds.length, 2)
  assert.deepEqual(r.gaps.map((g) => g.reason), ['No timeline block in the kit'])
  assert.deepEqual(r.map.lowConfidence.map((x) => [x.page, x.block, x.html]), [['/about', 'content', '<div class="timeline">1999</div>']])
  assert.deepEqual(r.map.changed, [{ ref: 'about', path: '/about', locale: 'no', removed: ['content'], added: ['timeline'] }])
  assert.equal(r.css.properties['letter-spacing'], 1)
  assert.ok(r.css.text.includes('.site-timeline'))
  assert.deepEqual(r.customBlocks, ['timeline'])
  assert.deepEqual(r.theme.keys, ['colors.primary', 'typography.h2.size', 'fonts'])
  // Only the page with open problems is sampled.
  assert.deepEqual(r.samples.map((s) => s.page), ['/about'])
})

test('samples are capped one by one and in all', () => {
  const big = 'x'.repeat(MAX_SAMPLE * 2)
  const n = Math.ceil(MAX_SAMPLES / MAX_SAMPLE) + 3
  const pages = Array.from({ length: n }, (_, i) => ({ url: `${OLD}/p${i}`, path: `/p${i}`, template: 't', mainHtml: big }))
  const { repo, out } = move({ pages })
  const qc = JSON.parse(fs.readFileSync(path.join(out, 'qc.json'), 'utf8'))
  qc.pages = pages.map((p) => ({ path: p.path, problems: [{ kind: 'text', detail: 'off' }] }))
  write(path.join(out, 'qc.json'), qc)
  const r = buildReport(out, { repo })
  assert.ok(r.samples.every((s) => s.html.length === MAX_SAMPLE))
  assert.ok(r.samples.reduce((n, s) => n + s.html.length, 0) <= MAX_SAMPLES)
  assert.ok(r.samples.length < n)
  assert.ok(r.notes.some((x) => x.includes('samples were left out')))
})

test('learn writes learn.json and learn.md', () => {
  const { repo, out } = move()
  learn(out, { repo })
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'learn.json'), 'utf8')).version, 1)
  const md = fs.readFileSync(path.join(out, 'learn.md'), 'utf8')
  assert.match(md, /Move report for old\.example/)
  assert.match(md, /No timeline block in the kit/)
  assert.match(md, /Changed by hand: \/about \(no\): content → timeline/)
})

test('a folder without a move is refused', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-'))
  assert.throws(() => buildReport(empty, { repo: empty }), /not a move folder/)
})

test('send refuses without the customer\'s yes, and without an address', async () => {
  const fake = async () => { throw new Error('must not post') }
  const no = move({ intake: { kitReport: false } })
  learn(no.out, { repo: no.repo })
  assert.equal(consented(no.out), false)
  await assert.rejects(send(no.out, { to: 'https://collector.example/api/kit-reports/submit', postJson: fake }), /has not agreed/)
  const none = move()
  learn(none.out, { repo: none.repo })
  await assert.rejects(send(none.out, { to: 'https://collector.example/api/kit-reports/submit', postJson: fake }), /has not agreed/)
  const yes = move({ intake: { kitReport: true } })
  learn(yes.out, { repo: yes.repo })
  await assert.rejects(send(yes.out, { to: '', postJson: fake }), /No collector address/)
})

test('send posts learn.json once the customer said yes', async () => {
  const got = []
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => { got.push({ method: req.method, type: req.headers['content-type'], body: Buffer.concat(chunks).toString('utf8') }); res.writeHead(201, { 'content-type': 'application/json' }); res.end('{"id":1}') })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  try {
    const { repo, out } = move({ intake: { kitReport: true } })
    learn(out, { repo })
    const r = await send(out, { to: `http://127.0.0.1:${server.address().port}/api/kit-reports/submit`, allowPrivate: true })
    assert.equal(r.status, 201)
    assert.equal(got[0].method, 'POST')
    assert.equal(got[0].type, 'application/json')
    assert.equal(JSON.parse(got[0].body).site.host, 'old.example')
  } finally { await new Promise((r) => server.close(r)) }
})

test('post keeps the private-address guard', async () => {
  await assert.rejects(post('http://127.0.0.1:9/x', '{}'), /private|local|standard ports/i)
})
