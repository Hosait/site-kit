import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkKitReport, hourlyLimiter, reportSummary, REPORTS_PER_HOUR, type KitReport } from '../../src/lib/kit-reports'

/** The smallest report `site-builder learn` writes. */
const report = () => ({
  version: 1,
  createdAt: '2026-12-05T10:00:00.000Z',
  kit: { name: 'site-kit', version: '1.0.0', commit: 'abc', committedAt: null },
  site: { source: 'https://old.example/', host: 'old.example', newBase: 'https://new.example', pages: 2, templates: 1 },
  assess: null,
  qc: { checkedAt: '2026-12-05T10:00:00Z', pass: false, complete: true, summary: {}, thresholds: {}, open: [{ kind: 'nav', count: 2, pages: 1, examples: [] }], design: [], accepted: [{ kind: 'text', reason: 'r', pages: 1, examples: [] }], rounds: [] },
  gaps: [{ sourceUrl: 'https://old.example/a', section: 'section 1', reason: 'no timeline block' }],
  map: { lowConfidence: [], changed: [{ ref: 'a', path: '/a', locale: 'no', removed: ['content'], added: ['timeline'] }] },
  css: { bytes: 10, properties: { color: 1 }, selectors: ['.a'], text: '.a{color:red}' },
  customBlocks: ['timeline'],
  theme: { keys: ['colors.primary'] },
  samples: [{ page: '/a', template: 't', html: '<main></main>' }],
  notes: [],
})

test('a report as learn writes it passes', () => {
  assert.deepEqual(checkKitReport(report()), [])
})

test('a report missing a part, with an unknown part, or of another version is refused', () => {
  const { gaps: _gaps, ...missing } = report()
  assert.match(checkKitReport(missing).join('\n'), /gaps/)
  assert.match(checkKitReport({ ...report(), extra: 1 }).join('\n'), /additional properties/)
  assert.match(checkKitReport({ ...report(), version: 2 }).join('\n'), /\/version/)
  assert.ok(checkKitReport('not a report').length)
})

test('a sample over 20 KB is refused', () => {
  const r = report()
  r.samples[0].html = 'x'.repeat(20481)
  assert.match(checkKitReport(r).join('\n'), /samples\/0\/html/)
})

test('the summary line says what the report holds', () => {
  assert.equal(reportSummary(report() as KitReport), 'qc not passed, 2 open · 1 accepted · 1 gaps · 1 map misses · 1 custom blocks')
  assert.match(reportSummary({ ...report(), qc: null } as KitReport), /^no qc/)
})

test('each address may send a few reports an hour', () => {
  let now = 0
  const limited = hourlyLimiter(REPORTS_PER_HOUR, () => now)
  for (let i = 0; i < REPORTS_PER_HOUR; i++) assert.equal(limited('1.2.3.4'), false)
  assert.equal(limited('1.2.3.4'), true)
  assert.equal(limited('5.6.7.8'), false)
  now = 3_600_001
  assert.equal(limited('1.2.3.4'), false)
})
