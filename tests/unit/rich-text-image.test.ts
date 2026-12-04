import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { RichText } from '../../src/components/RichText'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

// A picture in text is drawn at most at its own width: a 180 px logo stays 180 px, a photo
// wider than the column fills it.
const withPicture = (width: number) => ({
  root: {
    type: 'root', direction: null, format: '', indent: 0, version: 1,
    children: [{ type: 'upload', version: 3, format: '', fields: null, id: 'u1', relationTo: 'media', value: { id: 1, url: '/media/logo.png', width, height: 60, mimeType: 'image/png', alt: '', sizes: {} } }],
  },
})
const img = (width: number) => (renderToStaticMarkup(createElement(RichText, { data: withPicture(width) as never, site: DEFAULT_SITE, locale: DEFAULT_LOCALE })).match(/<img[^>]*>/) ?? [''])[0]

test('a picture in text keeps its own size when it is smaller than the column', () => {
  const logo = img(180)
  assert.match(logo, /width="180"/)
  assert.match(logo, /class="[^"]*max-w-full/)
  assert.doesNotMatch(logo, /class="(?:[^"]*\s)?w-full[\s"]/)
})

test('a video in text loads nothing until clicked: a play button and the note, no iframe', () => {
  const data = {
    root: {
      type: 'root', direction: null, format: '', indent: 0, version: 1,
      children: [{ type: 'block', version: 2, format: '', fields: { id: 'v1', blockName: '', blockType: 'textVideo', url: 'https://www.youtube.com/watch?v=0wuVcrDBSSw', title: 'We are Abler' } }],
    },
  }
  const html = renderToStaticMarkup(createElement(RichText, { data: data as never, site: DEFAULT_SITE, locale: DEFAULT_LOCALE }))
  assert.doesNotMatch(html, /<iframe|youtube/)
  assert.match(html, /<button[^>]*aria-label="[^"]*: We are Abler"/)
  assert.match(html, /kit-video-note/)
})
