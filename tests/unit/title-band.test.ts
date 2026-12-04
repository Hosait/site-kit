import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { TitleBand } from '../../src/components/TitleBand'

// The band takes the breadcrumbs' place: below a section, the section's name leads back to it.
test('the title band names the section as the h1, and links to it from a page below it', () => {
  const below = renderToStaticMarkup(createElement(TitleBand, { text: 'About Us', href: '/en/about' }))
  assert.match(below, /<h1 class="t-display"><a [^>]*href="\/en\/about"[^>]*>About Us<\/a><\/h1>/)
  const top = renderToStaticMarkup(createElement(TitleBand, { text: 'About Us' }))
  assert.match(top, /<h1 class="t-display">About Us<\/h1>/)
})
