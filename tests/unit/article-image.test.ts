import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ArticleAside } from '../../src/components/ArticleAside'
import { mergeAppearance } from '../../src/lib/appearance'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'
import { tokenProblems } from '../../src/lib/theme-tokens'

// The article picture's shape is a theme setting: at its own shape (the default, as before), or
// cut to an upright 3:4 from its focal point, as article templates with a fixed image view do.

const image = { id: 1, url: '/media/a.webp', width: 1800, height: 1200, mimeType: 'image/webp', alt: '', focalX: 40, focalY: 50, sizes: { sm: { url: '/media/a-640.webp', width: 640, height: 427 } } }
const article = { id: 1, title: 'Terms of reference', slug: 'terms', site: DEFAULT_SITE, kind: 'news', publishedAt: '2026-09-22T09:00:00.000Z', heroImage: image, content: null } as never
const html = (shape?: 'natural' | 'portrait') => renderToStaticMarkup(createElement(ArticleAside, { article, site: DEFAULT_SITE, locale: DEFAULT_LOCALE, image: shape }))

test('by default the article picture keeps its own shape', () => {
  const h = html()
  assert.doesNotMatch(h, /aspect-\[3\/4\]/)
  assert.doesNotMatch(h, /object-fit:cover/)
})

test('portrait: the picture is cut to an upright 3:4 from its focal point', () => {
  const h = html('portrait')
  assert.match(h, /aspect-\[3\/4\][^>]*><img[^>]*object-fit:cover;object-position:40% 50%/)
  // a 3:2 picture cut to 3:4 is drawn twice as wide as its column
  assert.match(h, /sizes="\(min-width: 48rem\) 80vw, 200vw"/)
})

test('the aside layout gives the text more room than the picture, and starts it below the share links', () => {
  const h = html()
  assert.match(h, /md:grid-cols-\[4fr_5fr\]/)
  assert.match(h, /mailto:[\s\S]*<\/ul><\/div><div class="md:col-start-2 md:row-start-3">/)
})

test('the theme check takes natural or portrait, and «Utseende» sets it over theme.json', () => {
  assert.deepEqual(tokenProblems({ article: { image: 'portrait' } }), [])
  assert.ok(tokenProblems({ article: { image: 'square' } } as never).includes('article.image must be natural, portrait'))
  const merged = mergeAppearance({ article: { layout: 'aside' } } as never, { article: { image: 'portrait', layout: null } } as never)
  assert.deepEqual(merged.article, { layout: 'aside', image: 'portrait' })
})
