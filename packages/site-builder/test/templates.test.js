import assert from 'node:assert/strict'
import { test } from 'node:test'

import { describeTemplates, exampleLayout, pageRole } from '../src/templates.js'

const p = (path, template, extra = {}) => ({ url: 'https://acme.no' + path, path, template, outline: ['section.hero', 'div.text'], ...extra })

test('a page is the home page (also of a language), an article or a page', () => {
  assert.equal(pageRole(p('/', 'a')), 'home')
  assert.equal(pageRole(p('/en', 'a')), 'home')
  assert.equal(pageRole(p('/om', 'a')), 'page')
  assert.equal(pageRole(p('/nyheter/sak', 'a', { article: true })), 'article')
})

test('templates are named by role and where their pages live, most used first', () => {
  const t = describeTemplates([
    p('/', 'h'),
    p('/nyheter/a', 'n', { article: true }), p('/nyheter/b', 'n', { article: true }), p('/nyheter/c', 'n', { article: true }),
    p('/tjenester/x', 's'), p('/tjenester/y', 's'),
    p('/om', 'o'), p('/kontakt', 'o'),
  ])
  assert.deepEqual(t.map((x) => [x.id, x.name, x.role, x.count]), [
    ['n', 'Article (/nyheter/*)', 'article', 3],
    ['s', 'Page (/tjenester/*)', 'page', 2],
    ['o', 'Page (various places)', 'page', 2],
    ['h', 'Home', 'home', 1],
  ])
  assert.equal(t[1].where, '/tjenester/*')
  assert.equal(t[2].where, undefined)
  assert.deepEqual(t[0].outline, ['section.hero', 'div.text'])
  assert.deepEqual(t[0].examples, ['https://acme.no/nyheter/a', 'https://acme.no/nyheter/b', 'https://acme.no/nyheter/c'])
})

test('a one-page template is named by its path', () => {
  assert.equal(describeTemplates([p('/om-oss', 'x')])[0].name, 'Page (/om-oss)')
})

test('pages mostly in one folder are named by it, and two templates in the same places get different names', () => {
  const t = describeTemplates([
    p('/news/a', 'a'), p('/news/b', 'a'), p('/impact/c', 'a'),
    p('/news/d', 'b'), p('/impact/e', 'b'),
    p('/om', 'c'), p('/kontakt', 'c'),
    p('/x', 'd'), p('/y', 'd'),
  ])
  assert.deepEqual(t.map((x) => x.name), ['Page (/news/* and others)', 'Page (various places)', 'Page (various places) 2', 'Page (various places) 3'])
})

const SCHEMA = {
  definitions: {
    CardsBlock: { properties: {
      blockType: { const: 'cards' },
      heading: { type: ['string', 'null'] },
      background: { type: ['string', 'null'], enum: ['none', 'dark'] },
      image: { oneOf: [{ type: 'number' }, { $ref: '#/definitions/media' }] },
      cards: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, url: { type: 'string' }, link: { type: 'object', properties: { label: { type: 'string' }, url: { type: 'string' } } } } } },
      section: { $ref: '#/definitions/SectionSettings' },
    } },
    ContentBlock: { properties: { blockType: { const: 'content' }, richText: { type: ['object', 'null'] } } },
    SectionSettings: { type: 'object', properties: { anchor: { type: 'string' }, spaceTop: { type: 'string', enum: ['none', 'md'] } } },
  },
}

test('a page template keeps the sections, options, images and links, and puts example text in place of the words', () => {
  const layout = [
    { blockType: 'cards', heading: 'Våre tjenester', background: 'dark', image: 'photo-1', cards: [{ title: 'Råd', url: 'https://acme.no/rad', link: { label: 'Les mer', url: 'https://acme.no/rad' } }], section: { anchor: 'tjenester', spaceTop: 'md' } },
    { blockType: 'content', richText: { $html: '<p>Gammel tekst</p>' } },
    { blockType: 'unknown', heading: 'Kept as is' },
  ]
  const out = exampleLayout(layout, SCHEMA, 'no')
  assert.deepEqual(out[0], { blockType: 'cards', heading: 'Eksempeltekst', background: 'dark', image: 'photo-1', cards: [{ title: 'Eksempeltekst', url: 'https://acme.no/rad', link: { label: 'Eksempeltekst', url: 'https://acme.no/rad' } }], section: { anchor: 'tjenester', spaceTop: 'md' } })
  assert.deepEqual(out[1].richText, { $html: '<p>Eksempeltekst</p>' })
  assert.deepEqual(out[2], { blockType: 'unknown', heading: 'Kept as is' })
  assert.equal(exampleLayout(layout, SCHEMA, 'en')[0].heading, 'Example text')
  assert.equal(layout[0].heading, 'Våre tjenester', 'the mapped page itself is not changed')
})
