import assert from 'node:assert/strict'
import { test } from 'node:test'

import { headingId, pageContents } from '../../src/lib/page-contents'

const text = (...nodes: object[]) => ({ root: { type: 'root', children: nodes } })
const h = (tag: string, s: string) => ({ type: 'heading', tag, children: [{ type: 'text', text: s }] })
const p = (s: string) => ({ type: 'paragraph', children: [{ type: 'text', text: s }] })

test('page contents: the h2 headings in the text, in order, from the first section that has one', () => {
  const blocks = [
    { blockType: 'hero', heading: 'Case', text: 'Lead' },
    { blockType: 'facts', items: [{ label: 'Country', value: 'Kenya' }] },
    { blockType: 'content', richText: text(h('h2', 'Context / Background'), p('Text'), h('h3', 'Not listed')) },
    { blockType: 'textImage', richText: text(p('A quote')) },
    { blockType: 'columns', columns: [{ blocks: [{ blockType: 'content', richText: text(h('h2', 'Approach & Implementation')) }] }] },
  ]
  assert.deepEqual(pageContents(blocks), {
    start: 2,
    items: [
      { id: 'context-background', text: 'Context / Background' },
      { id: 'approach-implementation', text: 'Approach & Implementation' },
    ],
  })
})

test('page contents: an introduction stays above the list, which starts with the section after it', () => {
  const blocks = [
    { blockType: 'hero', heading: 'About' },
    { blockType: 'textImage', richText: text(h('h2', 'Building Better Futures'), p('Intro')) },
    { blockType: 'textImage', richText: text(h('h3', 'What is financial inclusion?'), p('Text')) },
    { blockType: 'content', richText: text(h('h2', 'Our Vision')) },
    { blockType: 'content', richText: text(h('h2', 'Our Funds')) },
  ]
  assert.deepEqual(pageContents(blocks, { intro: true }), {
    start: 2,
    items: [
      { id: 'our-vision', text: 'Our Vision' },
      { id: 'our-funds', text: 'Our Funds' },
    ],
  })
  // Without it the introduction is the list's first item, as before.
  assert.equal(pageContents(blocks).start, 1)
  assert.equal(pageContents(blocks).items[0].text, 'Building Better Futures')
})

test('page contents: none without h2 headings, and an empty heading is left out', () => {
  assert.deepEqual(pageContents([{ blockType: 'content', richText: text(h('h2', ' '), p('x')) }]), { items: [], start: 0 })
  assert.deepEqual(pageContents(null), { items: [], start: 0 })
})

test('page contents: anchors are made from the heading text', () => {
  assert.equal(headingId('In the field: customer stories'), 'in-the-field-customer-stories')
})
