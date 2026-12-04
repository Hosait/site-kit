import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { type AdminHit, mergeHits, seesSite } from '../../src/lib/search/admin'

const hit = (kind: AdminHit['kind'], id: number, over: Partial<AdminHit> = {}): AdminHit => ({ kind, id, title: `${kind} ${id}`, site: 'main', path: null, snippet: '', draft: false, ...over })

test('admin search: title matches first, then full-text hits, each document once and at most the limit', () => {
  const titles = [hit('page', 1, { draft: true }), hit('article', 7)]
  const text = [hit('article', 7, { snippet: '… ⟦word⟧ …' }), hit('person', 3), hit('page', 1), hit('document', 9)]
  assert.deepEqual(mergeHits(titles, text).map((h) => `${h.kind}:${h.id}`), ['page:1', 'article:7', 'person:3', 'document:9'])
  // The title match wins over the same document's text hit (a draft stays marked as one).
  assert.equal(mergeHits(titles, text)[0].draft, true)
  assert.equal(mergeHits(titles, text, 2).length, 2)
})

test('admin search: admins and one-site kits see every site, editors their own; a hit for no site is seen by all', () => {
  const editor = { role: 'editor', sites: ['main'] } as never
  assert.equal(seesSite(editor, ['main'], false), true)
  assert.equal(seesSite(editor, ['other'], false), false)
  assert.equal(seesSite(editor, ['other', 'main'], false), true)
  assert.equal(seesSite(editor, [], false), true)
  assert.equal(seesSite({ role: 'admin', sites: [] } as never, ['other'], false), true)
  assert.equal(seesSite(editor, ['other'], true), true)
})

test('the search index is kept on every site: the admin search uses it, the switch only decides the visitors\' search', () => {
  const indexer = readFileSync('src/lib/search/indexer.ts', 'utf8')
  assert.doesNotMatch(indexer, /FEATURES\.search/)
  const config = readFileSync('src/payload.config.ts', 'utf8')
  assert.match(config, /'\/components\/admin\/AdminSearch#AdminSearch'/)
  assert.match(config, /endpoints: \[adminSearchEndpoint\b/)
})
