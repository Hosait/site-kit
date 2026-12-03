import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { pageBlocks } from '../../src/blocks/configs'
import { carriesPageTitle, VideoComponent } from '../../src/blocks/VideoComponent'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

// A video can carry text and tags, under it or beside it. Beside it, at the top of a page, its
// heading is the page's title, so the page does not print the title a second time.

const props = { site: DEFAULT_SITE, locale: DEFAULT_LOCALE }
const richText = { root: { type: 'root', direction: null, format: '', indent: 0, version: 1, children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', version: 1, text: 'Our mission' }] }] } }
const video = (extra: Record<string, unknown> = {}) =>
  ({ blockType: 'video', url: 'https://www.youtube.com/watch?v=0wuVcrDBSSw', heading: 'We are Abler Nordic!', richText, tags: 'access, partnerships', ...extra }) as never
const html = (block: never, isFirst = false) => renderToStaticMarkup(createElement(VideoComponent, { ...props, block, isFirst }))

test('video: by default the heading is above, the text and tags under the video, the note on the picture', () => {
  const h = html(video())
  assert.match(h, /<h2[^>]*>We are Abler Nordic!<\/h2>[\s\S]*aspect-video[\s\S]*Our mission[\s\S]*kit-tag[^>]*>access</)
  assert.doesNotMatch(h, /md:grid-cols-2/)
  assert.match(h, /<button[^>]*>[\s\S]*absolute bottom-3[^>]*>[^<]+<\/span><\/button>/)
})

test('video beside: two columns, the heading is h1 only as the first block, the note under the video', () => {
  const first = html(video({ layout: 'beside' }), true)
  assert.match(first, /md:grid-cols-2[\s\S]*aspect-video[\s\S]*kit-video-note[\s\S]*<h1[^>]*>We are Abler Nordic!<\/h1>[\s\S]*Our mission[\s\S]*partnerships/)
  assert.doesNotMatch(first, /absolute bottom-3/)
  assert.match(html(video({ layout: 'beside' })), /<h2[^>]*>We are Abler Nordic!<\/h2>/)
})

test('video: no text or tags adds nothing', () => {
  const h = html(video({ richText: null, tags: null }))
  assert.doesNotMatch(h, /kit-tag|mt-6 space-y-6/)
})

test('the page title is left to a hero, or to a video beside its text that has a heading', () => {
  assert.equal(carriesPageTitle({ blockType: 'hero' }), true)
  assert.equal(carriesPageTitle({ blockType: 'video', layout: 'beside', heading: 'We are Abler Nordic!' }), true)
  assert.equal(carriesPageTitle({ blockType: 'video', layout: 'beside', heading: '' }), false)
  assert.equal(carriesPageTitle({ blockType: 'video', layout: 'wide', heading: 'A video' }), false)
  assert.equal(carriesPageTitle({ blockType: 'content' }), false)
  assert.equal(carriesPageTitle(undefined), false)
})

test('the video block offers text, tags and the layout, full width by default', () => {
  const fields = pageBlocks.find((b) => b.slug === 'video')!.fields as { name?: string; defaultValue?: unknown }[]
  assert.ok(['richText', 'tags'].every((n) => fields.some((f) => f.name === n)))
  assert.equal(fields.find((f) => f.name === 'layout')?.defaultValue, 'wide')
})
