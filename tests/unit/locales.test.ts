import assert from 'node:assert/strict'
import { test } from 'node:test'

import { formatDate, negotiateLocale, otherLocale, searchRewrite } from '../../src/lib/locales'
import { DEFAULT_LOCALE, isLocale, LOCALE_CONFIG, LOCALES, SITE_CONFIG } from '../../src/lib/sites'

// These read site/config.ts, so they hold for one locale or two, whichever the site has.
const others = LOCALES.filter((l) => l !== DEFAULT_LOCALE)

test('otherLocale gives the second locale, or null with one', () => {
  if (LOCALES.length === 1) assert.equal(otherLocale(DEFAULT_LOCALE), null)
  for (const l of others) {
    assert.equal(otherLocale(DEFAULT_LOCALE), l)
    assert.equal(otherLocale(l), DEFAULT_LOCALE)
  }
})

test('negotiateLocale: own code, aliases, English for the rest, default when empty', () => {
  for (const l of LOCALES) {
    assert.equal(negotiateLocale(`${l}-XX,${l};q=0.9`), l)
    for (const alias of LOCALE_CONFIG[l].aliases as readonly string[]) assert.equal(negotiateLocale(`${alias}-XX,${alias};q=0.9`), l)
  }
  assert.equal(negotiateLocale('de-DE'), isLocale('en') ? 'en' : DEFAULT_LOCALE)
  assert.equal(negotiateLocale(''), DEFAULT_LOCALE)
  assert.equal(negotiateLocale(null), DEFAULT_LOCALE)
})

test('negotiateLocale gives the default locale when the wanted one has no home page', () => {
  for (const l of others) {
    assert.equal(negotiateLocale(l, [DEFAULT_LOCALE]), DEFAULT_LOCALE)
    assert.equal(negotiateLocale(l, LOCALES), l)
  }
  assert.equal(negotiateLocale('de-DE', [DEFAULT_LOCALE]), DEFAULT_LOCALE)
  assert.equal(negotiateLocale(DEFAULT_LOCALE, [DEFAULT_LOCALE]), DEFAULT_LOCALE)
})

test('searchRewrite matches each locale only with its own segment', () => {
  for (const l of LOCALES) {
    const segment = LOCALE_CONFIG[l].searchSegment
    assert.deepEqual(searchRewrite(`/${l}/${segment}`), { locale: l })
    assert.deepEqual(searchRewrite(`/${l}/${segment}/`), { locale: l })
    assert.equal(searchRewrite(`/${l}/${segment}/extra`), null)
    assert.equal(searchRewrite(`/xx/${segment}`), null)
    for (const o of LOCALES) {
      if (LOCALE_CONFIG[o].searchSegment !== segment) assert.equal(searchRewrite(`/${l}/${LOCALE_CONFIG[o].searchSegment}`), null)
    }
  }
})

test('formatDate uses the locale and the site time zone', () => {
  // 22:30 UTC on 11 October is already 12 October in Oslo.
  const inOslo: Record<string, string> = { 'nb-NO': '12. oktober 2026', 'en-GB': '12 October 2026' }
  for (const l of LOCALES) {
    const want = inOslo[LOCALE_CONFIG[l].intl]
    if (want && SITE_CONFIG.timezone === 'Europe/Oslo') assert.equal(formatDate('2026-10-11T22:30:00Z', l), want)
    else assert.match(formatDate('2026-10-11T22:30:00Z', l), /2026/)
  }
  assert.equal(formatDate(null, DEFAULT_LOCALE), '')
  assert.equal(formatDate('not a date', DEFAULT_LOCALE), '')
})
