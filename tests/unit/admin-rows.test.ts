import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Block, Field } from 'payload'

import { withBlockLabel, withRowLabels } from '../../src/fields/rowLabels'
import { publicFileURL } from '../../src/lib/file-url'
import { rowSummary } from '../../src/lib/row-summary'

const lexical = (...paragraphs: string[]) => ({
  root: { type: 'root', children: paragraphs.map((text) => ({ type: 'paragraph', children: [{ type: 'text', text }] })) },
})

test('row summary: a section reads by its first words, a menu item by its link text', () => {
  assert.equal(rowSummary({ blockType: 'content', richText: lexical('We invest to deliver', 'measurable impact.') }), 'We invest to deliver measurable impact.')
  assert.equal(rowSummary({ blockType: 'hero', title: 'Our impact', richText: lexical('Since 2008') }), 'Our impact')
  // A name the editor gave the section wins over its text.
  assert.equal(rowSummary({ blockName: 'Intro', title: 'Our impact' }), 'Intro')
  assert.equal(rowSummary({ link: { type: 'reference', reference: { relationTo: 'pages', value: 4 }, label: 'About Us' } }), 'About Us')
  // Rows of cards: the first card's title.
  assert.equal(rowSummary({ blockType: 'cards', items: [{ title: 'First card' }, { title: 'Second' }] }), 'First card')
  // Section settings are not content.
  assert.equal(rowSummary({ blockType: 'content', section: { anchor: 'top' } }), '')
  // A picture is named by its alt text, never by its address; without one, the section has no summary.
  const poster = { id: 9, filename: 'home-video-poster.jpg', mimeType: 'image/jpeg', url: '/api/media/file/home-video-poster.jpg' }
  assert.equal(rowSummary({ blockType: 'hero', variant: 'video', poster }), '')
  assert.equal(rowSummary({ blockType: 'hero', variant: 'video', poster: { ...poster, alt: 'Women at a market' } }), 'Women at a market')
  // A menu link's own address still names it.
  assert.equal(rowSummary({ url: 'https://example.com/report' }), 'https://example.com/report')
  assert.equal(rowSummary(undefined), '')
})

test('row summary: long text is cut with an ellipsis', () => {
  const text = rowSummary({ title: 'x'.repeat(100) }, 20)
  assert.equal(text.length, 20)
  assert.ok(text.endsWith('…'))
})

test('row labels: every array and block gets a header, a header of its own is kept', () => {
  const own = { path: '/own#Label' }
  const [nav, tabs] = withRowLabels([
    { name: 'nav', type: 'array', label: 'Menypunkter', fields: [{ name: 'children', type: 'array', fields: [] }] },
    { type: 'tabs', tabs: [{ label: 'A', fields: [{ name: 'social', type: 'array', fields: [], admin: { components: { RowLabel: own } } }] }] },
  ] as Field[]) as [Extract<Field, { type: 'array' }>, Extract<Field, { type: 'tabs' }>]
  assert.deepEqual(nav.admin?.components?.RowLabel, { path: '/components/admin/RowLabels#ItemLabel', clientProps: { singular: 'Menypunkter' } })
  assert.ok((nav.fields[0] as Extract<Field, { type: 'array' }>).admin?.components?.RowLabel)
  assert.equal((tabs.tabs[0].fields[0] as Extract<Field, { type: 'array' }>).admin?.components?.RowLabel, own)

  const block = withBlockLabel({ slug: 'content', labels: { singular: 'Tekst', plural: 'Tekster' }, fields: [] } as Block)
  assert.deepEqual(block.admin?.components?.Label, { path: '/components/admin/RowLabels#BlockLabel', clientProps: { blockLabel: 'Tekst' } })
})

test('file address: Payload serves the file locally', () => {
  // S3_BUCKET is not set in tests; on Hosait the same name points into s3.hosait.com (plugins/index.ts).
  assert.equal(publicFileURL('media', 'a b-400x225.webp'), '/api/media/file/a%20b-400x225.webp')
})
