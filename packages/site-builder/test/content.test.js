import assert from 'node:assert/strict'
import { test } from 'node:test'

import { contentModel, contentReport, fromGatsby, kindOf, peopleIn, personOf } from '../src/content.js'
import { parseDate } from '../src/html.js'

test('dates are read as pages and CMSs write them', () => {
  assert.equal(parseDate('2024-04-23T09:00:00Z'), '2024-04-23')
  assert.equal(parseDate('April 23, 2024'), '2024-04-23')
  assert.equal(parseDate('Published 23 Apr 2024'), '2024-04-23')
  assert.equal(parseDate('23. april 2024'), '2024-04-23')
  assert.equal(parseDate('3. okt. 2023'), '2023-10-03')
  assert.equal(parseDate('23.04.2024'), '2024-04-23')
  assert.equal(parseDate('04/23/2024'), '2024-04-23')
  assert.equal(parseDate('31.02.2024'), undefined)
  assert.equal(parseDate('Since 2008'), undefined)
  assert.equal(parseDate('16.8M clients'), undefined)
})

const gatsby = (chunk, data) => ({ componentChunkName: `component---src-${chunk}-js`, result: { data } })

test('a Gatsby page names its template, its CMS type, the date it was written and its fields', () => {
  const post = fromGatsby(gatsby('templates-post', { prismicArticle: { uid: 'a', first_publication_date: '2026-01-02T10:00:00+0000', data: { title: { text: 'A' }, date: 'April 23, 2024', body: [] } }, related: { edges: [] } }))
  assert.deepEqual(post, { template: 'templates/post', cmsType: 'prismicArticle', date: '2024-04-23', fields: ['body', 'date', 'title'] })
  // No date field: when it was first published.
  assert.equal(fromGatsby(gatsby('templates-story', { prismicStory: { first_publication_date: '2019-01-01T08:00:00+0000', data: {} } })).date, '2019-01-01')
  // A page of its own: the template only, and a list of other documents is not its type.
  assert.deepEqual(fromGatsby(gatsby('pages-about-index', { allPrismicArticle: { edges: [] }, page: { data: {} } })), { template: 'pages/about/index' })
})

test('people come from the CMS lists of records with a name and a role', () => {
  const node = (name, title, body) => ({ node: { uid: name, data: { name: { text: name }, title, body: { html: `<p>${body}</p>` } } } })
  const data = {
    page: { data: { title: { text: 'Our team' } } },
    board: { edges: [node('Anders Misund', 'Chair of the Board', 'Prior to &amp; after'), node('Johan H. Andresen', 'Board member', 'Owner.')] },
    empty: { edges: [] },
    tags: { edges: [{ node: { data: { name: 'climate' } } }, { node: { data: { name: 'india' } } }] },
  }
  assert.deepEqual(peopleIn(data), [
    { name: 'Anders Misund', role: 'Chair of the Board', bio: 'Prior to & after', group: 'board' },
    { name: 'Johan H. Andresen', role: 'Board member', bio: 'Owner.', group: 'board' },
  ])
  // A title that is a headline, not a name, is no person.
  assert.equal(personOf({ data: { name: 'Why financial inclusion matters now', title: 'x' } }), null)
})

test('the content model: CMS types named as articles are articles of their kind, tag lists go to their list', () => {
  const cms = new Map()
  const pages = []
  const add = (p, c, extra = {}) => { pages.push({ path: p + '/', ...extra }); if (c) cms.set(p, c) }
  for (let i = 1; i <= 4; i++) add(`/news/n${i}`, { cmsType: 'prismicArticle', template: 'templates/post', date: `2024-0${i}-01` })
  for (let i = 1; i <= 3; i++) add(`/impact/meet-our-clients/s${i}`, { cmsType: 'prismicStory', date: '2020-01-01' })
  for (let i = 1; i <= 3; i++) add(`/video/v${i}`, { cmsType: 'prismicVideo', date: '2024-01-01' })
  for (const t of ['climate', 'india']) add(`/videos/tag/${t}`, { cmsType: 'prismicTag' })
  add('/about', { template: 'pages/about/index' })
  const m = contentModel(pages, cms, { kinds: ['news', 'blog', 'story'] })
  const t = (id) => m.types.find((x) => x.id === id)
  assert.deepEqual([t('prismicArticle').target, t('prismicArticle').kind, t('prismicArticle').prefix, t('prismicArticle').dates], ['article', 'news', '/news/', ['2024-01-01', '2024-04-01']])
  assert.equal(t('prismicStory').kind, 'story')
  assert.equal(t('prismicVideo').target, 'page')
  assert.deepEqual([t('prismicTag').target, t('prismicTag').listing], ['taxonomy', '/videos'])
  assert.deepEqual(m.pages['/news/n2'], { type: 'prismicArticle', date: '2024-02-01' })
  const report = contentReport({ ...m, source: 'https://old.example/' })
  assert.match(report, /\| prismicStory \| 3 \| \/impact\/meet-our-clients\/ \| 100 % .*\*\*article\*\* \(story\)/)
  assert.match(report, /Dated, but named as neither articles nor news: prismicVideo \(3\)/)
})

test('without a CMS, a folder of dated pages is articles and the rest are pages', () => {
  const pages = [
    ...['a', 'b', 'c', 'e'].map((s) => ({ path: `/aktuelt/${s}`, dateShown: '2024-05-01' })),
    { path: '/aktuelt/d' },
    { path: '/tjenester/rad', dateShown: '2024-05-01' },
    { path: '/om-oss' },
  ]
  const m = contentModel(pages, new Map(), { kinds: ['news', 'blog'] })
  assert.deepEqual(m.types.map((t) => [t.id, t.target, t.kind ?? null]), [['/aktuelt/', 'article', 'news'], ['/tjenester/', 'page', null], ['pages', 'page', null]])
  assert.equal(m.pages['/aktuelt/d'].date, undefined)
})

test('a type gets the kind its name or address says, else news', () => {
  assert.equal(kindOf('wpPost /blogg/', ['news', 'blog']), 'blog')
  assert.equal(kindOf('/nyheter/', ['news', 'blog']), 'news')
  assert.equal(kindOf('prismicCaseStudy', ['news', 'blog']), 'news')
})
