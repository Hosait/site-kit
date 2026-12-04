import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { TitleBand } from '../../src/components/TitleBand'
import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

// The band takes the breadcrumbs' place: below a section, the section's name leads back to it.
test('the title band names the section as the h1, and links to it from a page below it', () => {
  const below = renderToStaticMarkup(createElement(TitleBand, { text: 'About Us', href: '/en/about' }))
  assert.match(below, /<h1 class="t-display"><a [^>]*href="\/en\/about"[^>]*>About Us<\/a><\/h1>/)
  const top = renderToStaticMarkup(createElement(TitleBand, { text: 'About Us' }))
  assert.match(top, /<h1 class="t-display">About Us<\/h1>/)
})

// On a page with the band, a hero that repeats the band's text shows it but is not a second heading.
test('a hero under the band that repeats its text is not a second heading', async () => {
  const { HeroComponent } = await import('../../src/blocks/components')
  const media = { id: 1, url: '/media/a.jpg', width: 800, height: 600, mimeType: 'image/jpeg', alt: '' }
  const hero = (heading: string, h1Above?: string) =>
    renderToStaticMarkup(createElement(HeroComponent, { site: DEFAULT_SITE, locale: DEFAULT_LOCALE, isFirst: false, h1Above, block: { blockType: 'hero', variant: 'panel', media, heading } } as never))
  const same = hero('Partners', 'Partners')
  assert.doesNotMatch(same, /<h[1-6][^>]*>Partners</)
  assert.match(same, /<p class="t-h2[^"]*">Partners<\/p>/)
  assert.match(hero('Case Studies', 'Technical Assistance Facility'), /<h2 class="t-h2[^"]*">Case Studies<\/h2>/)
})
