import assert from 'node:assert/strict'
import { test } from 'node:test'

import { learningsMarkdown, normalise, rank, signalsOf } from '../../scripts/kit/learnings'

type R = Parameters<typeof signalsOf>[0]
const report = (host: string, over: Partial<R> = {}): R => ({
  version: 1,
  createdAt: '2026-12-05T10:00:00Z',
  kit: {},
  site: { host },
  qc: { pass: false, open: [{ kind: 'nav', count: 1 }], design: [{ detail: 'h2: 32 px … (typography.h2.size)', token: 'typography.h2.size', accepted: null }], accepted: [{ kind: 'text', reason: 'The video loads on click at https://x.example/1', pages: 3 }] },
  gaps: [{ sourceUrl: `https://${host}/a`, section: 'section 2', reason: 'No timeline block' }],
  map: { lowConfidence: [{ page: '/a', block: 'content', why: 'no rule' }], changed: [{ path: '/a', removed: ['content'], added: ['timeline'] }] },
  css: { properties: { 'letter-spacing': 2 } },
  customBlocks: ['timeline'],
  samples: [],
  ...over,
}) as R

test('normalise drops what differs from site to site', () => {
  assert.equal(normalise('The video at https://a.example/x loads in 3 s, «Om oss»'), 'the video at <url> loads in <n> s, <text>')
})

test('one report gives a signal for each thing the kit lacked', () => {
  const keys = signalsOf(report('a.example')).map((s) => s.key)
  assert.deepEqual(keys, ['qc:nav', 'design:typography.h2.size', 'accepted:text:the video loads on click at <url>', 'gap:no timeline block', 'map:unsure:content', 'map:removed:content', 'map:added:timeline', 'css:letter-spacing', 'block:timeline'])
})

test('signals are ranked by the number of sites, then by how often', () => {
  const ranked = rank([report('a.example'), report('b.example', { customBlocks: [] }), report('a.example', { gaps: [] })])
  const timeline = ranked.find((r) => r.key === 'gap:no timeline block')!
  assert.deepEqual(timeline.sites, ['a.example', 'b.example'])
  assert.equal(timeline.count, 2)
  const block = ranked.find((r) => r.key === 'block:timeline')!
  assert.deepEqual(block.sites, ['a.example'])
  assert.ok(ranked.indexOf(timeline) < ranked.indexOf(block))
})

test('a grouping joins signals under one key', () => {
  const ranked = rank([report('a.example'), report('b.example', { gaps: [{ sourceUrl: '', section: 's', reason: 'Needs a vertical timeline' }] })], { group: (s) => (s.key.startsWith('gap:') ? 'gap:timeline' : s.key) })
  assert.deepEqual(ranked.find((r) => r.key === 'gap:timeline')!.sites, ['a.example', 'b.example'])
})

test('the markdown is a table, most sites first, with pipes escaped', () => {
  const md = learningsMarkdown([report('a.example')], rank([report('a.example', { gaps: [{ sourceUrl: '', section: 's', reason: 'a | b' }] })]))
  assert.match(md, /\| Sites \| Times \| What \| Examples \|/)
  assert.match(md, /a \\\| b/)
})
