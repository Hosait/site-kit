import assert from 'node:assert/strict'
import { test } from 'node:test'

import { fontUploadProblems, uploadedFontsCss } from '../../src/lib/site-fonts'
import { SiteFonts } from '../../src/collections/SiteFonts'

// B1b: a font file uploaded in the admin («Skriftfiler») takes over one of the site's three font
// slots (text, display, accent) from site/fonts.ts, without a deploy.

const woff2 = (size = 100) => Buffer.concat([Buffer.from('wOF2'), Buffer.alloc(size)])

test('only a real woff2 or woff of at most 1 MB is accepted, and the refusal is in Norwegian', () => {
  assert.deepEqual(fontUploadProblems(woff2(), 'untitled-serif.woff2'), [])
  assert.deepEqual(fontUploadProblems(Buffer.concat([Buffer.from('wOFF'), Buffer.alloc(10)]), 'trade-gothic.woff'), [])
  assert.deepEqual(fontUploadProblems(woff2(), 'untitled.ttf'), ['Bare woff2- eller woff-filer kan lastes opp (ikke .ttf).'])
  assert.deepEqual(fontUploadProblems(Buffer.from('<html>'), 'fake.woff2'), ['Filen er ikke en ekte woff2-fil.'])
  assert.deepEqual(fontUploadProblems(woff2(1024 * 1024), 'big.woff2'), ['Filen er større enn 1 MB.'])
})

const file = (filename: string) => ({ filename })

test('each filled slot gets @font-face rules from the site itself, and its CSS variable', () => {
  const css = uploadedFontsCss({
    text: [
      { file: file('untitled-serif-regular.woff2'), weight: '400', style: 'normal' },
      { file: file('untitled-serif-italic.woff2'), weight: '400', style: 'italic' },
    ],
    accent: [{ file: file('franklin.woff'), weight: '100 900', style: 'normal' }],
  })
  assert.match(css, /@font-face\{font-family:"site-upload-text";src:url\("\/api\/site-fonts\/file\/untitled-serif-regular\.woff2"\) format\("woff2"\);font-weight:400;font-style:normal;font-display:swap\}/)
  assert.match(css, /font-family:"site-upload-text";src:url\("\/api\/site-fonts\/file\/untitled-serif-italic\.woff2"\) format\("woff2"\);font-weight:400;font-style:italic;/)
  assert.match(css, /src:url\("\/api\/site-fonts\/file\/franklin\.woff"\) format\("woff"\);font-weight:100 900;/)
  // html[data-site] outranks next/font's class on <html>, so the upload wins over site/fonts.ts.
  assert.match(css, /html\[data-site\]\{--font-site:"site-upload-text";--font-site-accent:"site-upload-accent";\}$/)
  assert.doesNotMatch(css, /site-upload-display/)
})

test('nothing uploaded, nothing added; a file that is gone or oddly named is left out', () => {
  assert.equal(uploadedFontsCss(null), '')
  assert.equal(uploadedFontsCss({ text: [] }), '')
  const css = uploadedFontsCss({
    display: [
      { file: null, weight: '400', style: 'normal' }, // the file was deleted
      { file: 7, weight: '400', style: 'normal' }, // not populated
      { file: file('x");}body{color:red;}.woff2'), weight: '400', style: 'normal' },
      { file: file('../secret.woff2'), weight: '400', style: 'normal' },
      { file: file('ok.woff2'), weight: 'bold', style: 'normal' },
      { file: file('ok.woff2'), weight: '400', style: 'oblique' },
    ],
  })
  assert.equal(css, '')
})

test('font files are public to read; only those who may change the look may upload or delete', async () => {
  const access = SiteFonts.access!
  const req = (role: string | null) => ({ req: { user: role ? { role } : null } }) as never
  assert.equal(await (access.read as (a: unknown) => unknown)(req(null)), true)
  for (const op of ['create', 'update', 'delete'] as const) {
    const fn = access[op] as (a: unknown) => unknown
    assert.equal(await fn(req('editor')), false, op)
    assert.equal(Boolean(await fn(req('admin'))), true, op)
  }
})

test('an upload must confirm a web licence', () => {
  const licensed = SiteFonts.fields.find((f) => 'name' in f && f.name === 'licensed') as { validate: (v: unknown) => unknown }
  assert.equal(licensed.validate(true), true)
  assert.equal(licensed.validate(false), 'Bekreft at dere har lisens til å bruke skriften på nettsider.')
})
