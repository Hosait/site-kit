import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PNG } from 'pngjs'

import { png } from './png.js'
import { bands, headingScore, imageKey, linkListScore, matchImages, matchLinks, matchPictures, metaProblems, pictureDistance, SAME_PICTURE, shownHtml, textSimilarity, uncropped, visualScore, wordDiff, words } from '../src/qc-score.js'

test('words come from text or HTML, lower case, letters and digits only', () => {
  assert.deepEqual(words('<p>Hello, <b>World</b> 2024!</p>'), ['hello', 'world', '2024'])
  assert.deepEqual(words('Blåbær og øl'), ['blåbær', 'og', 'øl'])
})

test('words of HTML are separated at every tag', () => {
  assert.deepEqual(words('<h3>Team</h3><p>Our people</p>'), ['team', 'our', 'people'])
})

test('text similarity counts shared words, order aside', () => {
  const hundred = Array.from({ length: 100 }, (_, i) => `w${i}`).join(' ')
  assert.equal(textSimilarity(hundred, hundred), 1)
  assert.equal(textSimilarity('', ''), 1)
  assert.equal(textSimilarity('a b c', 'x y z'), 0)
  assert.equal(textSimilarity(hundred, hundred.replace('w5 ', 'changed ')), 0.99)
  assert.equal(textSimilarity('<p>Om oss</p>', 'om   OSS'), 1)
})

test('headings are compared by text and order, not level', () => {
  const old = [{ level: 2, text: 'About us' }, { level: 2, text: 'Team' }, { level: 3, text: 'Contact' }]
  assert.equal(headingScore(old, [{ level: 1, text: 'About us' }, { level: 2, text: 'Team' }, { level: 3, text: 'Contact' }]).score, 1)
  const r = headingScore(old, [{ level: 1, text: 'About us' }, { level: 3, text: 'Contact' }])
  assert.equal(r.score, 2 / 3)
  assert.deepEqual(r.missing, ['team'])
  const swapped = headingScore(old, [{ text: 'Team' }, { text: 'About us' }, { text: 'Contact' }])
  assert.ok(swapped.score < 1)
})

test('a new h1 the old page did not have is not an extra heading', () => {
  const old = [{ level: 2, text: 'Vision' }, { level: 2, text: 'Mission' }]
  assert.equal(headingScore(old, [{ level: 1, text: 'Acme' }, { level: 2, text: 'Vision' }, { level: 2, text: 'Mission' }]).score, 1)
  // When the old page had an h1, a different one is still a difference.
  assert.ok(headingScore([{ level: 1, text: 'Home' }, ...old], [{ level: 1, text: 'Acme' }, ...old]).score < 1)
})

test('a heading split in two, or two joined, is matched by its text', () => {
  const old = [{ level: 2, text: 'Our impact Double bottom line' }, { level: 2, text: 'Team' }]
  const split = headingScore(old, [{ level: 2, text: 'Our impact' }, { level: 3, text: 'Double bottom line' }, { level: 2, text: 'Team' }])
  assert.equal(split.score, 1)
  assert.equal(headingScore([{ text: 'Our impact' }, { text: 'Double bottom line' }], [{ text: 'Our impact Double bottom line' }]).score, 1)
  // Two headings that are each on the old page stay two.
  assert.deepEqual(headingScore([{ text: 'Team' }, { text: 'Contact' }], [{ text: 'Team' }]).missing, ['contact'])
})

test('text a visitor does not see without opening it is not compared', () => {
  assert.equal(shownHtml('<p>A</p>'), '<p>A</p>')
  const closed = shownHtml('<details><summary>Kari</summary><p>Long bio</p></details><details open><summary>Ola</summary><p>Shown</p></details>')
  assert.match(closed, /Kari/)
  assert.doesNotMatch(closed, /Long bio/)
  assert.match(closed, /Shown/)
  assert.doesNotMatch(shownHtml('<div hidden>x1</div><template><p>x2</p></template><dialog><p>x3</p></dialog><p>y</p>'), /x1|x2|x3/)
  assert.equal(textSimilarity(shownHtml('<p>Team</p><details><summary>Kari</summary><p>Bio text here</p></details>'), '<p>Team</p><p>Kari</p>'), 1)
})

test('image keys drop what CMSs add to a file name', () => {
  assert.equal(imageKey('https://old.example/wp-content/uploads/2023/05/Team-Photo-1024x683.jpg'), 'team-photo')
  assert.equal(imageKey('https://new.example/api/media/file/team-photo-1-1600x900.webp'), 'team-photo')
  assert.equal(imageKey('/img/logo@2x.png'), 'logo')
  assert.equal(imageKey('/uploads/hall-scaled.jpg'), 'hall')
  assert.equal(imageKey('/uploads/hall-e1690000000123.jpg'), 'hall')
  assert.equal(imageKey('/uploads/annual-report-2024.png'), 'annual-report-2024')
})

test('old images are found by file name or alt text, each new image once', () => {
  const old = [{ src: 'https://o/a/team-800x600.jpg', alt: '' }, { src: 'https://o/b/x.png', alt: 'Our office' }, { src: 'https://o/c/gone.jpg', alt: '' }, { src: 'data:image/gif;base64,R0lGOD', alt: '' }]
  const fresh = [{ src: 'https://n/api/media/file/team-1-1600x900.webp', alt: 'Team' }, { src: 'https://n/api/media/file/office.webp', alt: 'Our office' }]
  const r = matchImages(old, fresh)
  assert.deepEqual(r.missing, ['https://o/c/gone.jpg'])
  assert.equal(r.score, 2 / 3)
  // Each new image counts once: two old pictures with the same alt text, one on the new page.
  assert.equal(matchImages([{ src: '/a/x.jpg', alt: 'Team' }, { src: '/b/y.jpg', alt: 'Team' }], [{ src: '/z.webp', alt: 'Team' }]).missing.length, 1)
  // One file at two sizes (a static folder per size) is one picture.
  assert.equal(matchImages([{ src: '/static/a1/800/x.jpg' }, { src: '/static/b2/400/x.jpg' }], [{ src: '/x.webp' }]).score, 1)
  // New images no old one matched are kept for comparing pictures.
  assert.deepEqual(matchImages([{ src: 'https://o/gone.jpg' }], [{ src: 'https://n/renamed.webp' }]).spare, ['https://n/renamed.webp'])
})

// A test picture: smooth shapes from a seed, w × h grey pixels; crop() cuts a window out of it.
function picture(seed, w = 96, h = 72) {
  const grey = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) grey[y * w + x] = 128 + 60 * Math.sin((x * (seed % 5 + 2)) / 13 + seed) + 60 * Math.cos((y * (seed % 3 + 2)) / 11 + seed * 2)
  return { w, h, grey }
}
const crop = (img, x0, y0, w, h) => {
  const grey = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) grey[y * w + x] = img.grey[(y0 + y) * img.w + x0 + x]
  return { w, h, grey }
}

test('the same picture, whole or cut to another shape, is close; another picture is not', () => {
  const photo = picture(1)
  assert.equal(pictureDistance(photo, photo), 0)
  // An upright 3:4 cut from a 4:3 photo, either way round.
  assert.ok(pictureDistance(photo, crop(photo, 30, 0, 54, 72)) <= SAME_PICTURE)
  assert.ok(pictureDistance(crop(photo, 0, 0, 54, 72), photo) <= SAME_PICTURE)
  assert.ok(pictureDistance(photo, picture(2)) > SAME_PICTURE)
  assert.ok(pictureDistance(photo, crop(picture(3), 10, 0, 54, 72)) > SAME_PICTURE)
})

test('a pale logo on white is the same logo after a resize tips its white a grey level', () => {
  const logo = (x0, y0) => {
    const grey = new Uint8Array(96 * 54).fill(255)
    for (let y = y0; y < y0 + 14; y++) for (let x = x0; x < x0 + 60; x++) if ((x >> 2) % 2) grey[y * 96 + x] = 170
    return { w: 96, h: 54, grey }
  }
  const caspian = logo(10, 20)
  const resized = { ...caspian, grey: caspian.grey.map((g, i) => (g === 255 && (i * 7919) % 3 === 0 ? 254 : g)) }
  assert.ok(pictureDistance(caspian, resized) <= SAME_PICTURE)
  assert.ok(pictureDistance(caspian, logo(30, 32)) > SAME_PICTURE)
})

test('an old picture under another name or cropped by its CDN is found by what it shows', () => {
  const old = 'https://images.cdn.example/site/Z8Wx_Untitled.png?auto=compress&rect=450,0,900,1200&w=900&h=1200&fit=max'
  // The whole picture, at a size worth comparing (a fallback src can ask for 800×1).
  assert.equal(uncropped(old), 'https://images.cdn.example/site/Z8Wx_Untitled.png?auto=compress&w=640')
  assert.equal(uncropped('https://o/a.jpg'), 'https://o/a.jpg')
  const photo = picture(1)
  const thumbs = new Map([
    [uncropped(old), photo],
    ['https://n/ta-terms-1280x1707.webp', crop(photo, 20, 0, 54, 72)],
    ['https://n/other.webp', picture(2)],
    ['https://o/unreadable.svg', null],
  ])
  assert.deepEqual(matchPictures([old, 'https://o/unreadable.svg'], ['https://n/other.webp', 'https://n/ta-terms-1280x1707.webp'], thumbs), [old])
  assert.deepEqual(matchPictures([old], ['https://n/other.webp'], thumbs), [])
  // The closest pair wins: a near miss listed first does not take another picture's match.
  const near = new Map([['https://o/a.jpg', photo], ['https://o/b.jpg', picture(4)], ['https://n/b.webp', picture(4)], ['https://n/a.webp', photo]])
  assert.deepEqual(matchPictures(['https://o/b.jpg', 'https://o/a.jpg'], ['https://n/a.webp', 'https://n/b.webp'], near), ['https://o/b.jpg', 'https://o/a.jpg'])
  // A picture shown twice on the old page (a lazy image and its <noscript> copy) is one picture.
  assert.deepEqual(matchImages([{ src: 'https://o/a.jpg' }, { src: 'https://o/a.jpg' }], [{ src: 'https://n/a.webp' }]).score, 1)
})

test('links to the old site count when the new page links to the same or the moved path', () => {
  const opts = { oldOrigin: 'https://www.old.example', newOrigin: 'http://127.0.0.1:3000', moved: new Map([['/om-oss', '/no/om-oss']]) }
  const r = matchLinks(
    ['https://old.example/kontakt/', 'https://www.old.example/om-oss', 'https://partner.example/x', 'mailto:Post@old.example', 'https://www.old.example/gone', 'javascript:void(0)'],
    ['http://127.0.0.1:3000/kontakt', 'http://127.0.0.1:3000/no/om-oss', 'https://partner.example/x', 'mailto:post@old.example'],
    opts,
  )
  assert.deepEqual(r.missing, ['https://www.old.example/gone'])
  assert.equal(r.score, 4 / 5)
  // A document now in the new site's own storage: the same file name under another address.
  const docs = matchLinks(
    ['https://cdn.example/site/Yb7A_ToR%20Kenya.pdf', 'https://cdn.example/site/report.pdf'],
    ['https://storage.example/site/documents/yb7a_tor%20kenya.PDF', 'https://storage.example/site/documents/other.pdf'],
    opts,
  )
  assert.deepEqual(docs.missing, ['https://cdn.example/site/report.pdf'])
  // Uploaded again: a new id in front of the same file name.
  const again = matchLinks(
    ['https://cdn.example/site/f66260c4-730e-4b90-b277-8398d3542c1d_Social+Report+1Q2019.pdf', 'https://cdn.example/site/Yb7AUOm3zw0SWR90_ToR.pdf', 'https://cdn.example/site/annual-report-20_2024.pdf'],
    ['https://storage.example/documents/a628eb6d-e477-4fcd-92e8-aac2084ffa92_Social%2BReport%2B1Q2019.pdf', 'https://storage.example/documents/Ffrk0_k9cSM5wxP__ToR.pdf', 'https://storage.example/documents/annual-report-21_2024.pdf'],
    opts,
  )
  assert.deepEqual(again.missing, ['https://cdn.example/site/annual-report-20_2024.pdf'])
})

test('links to the page itself are left out; safe links and a scheme typed twice count as where they go', () => {
  const opts = { oldOrigin: 'https://www.old.example', newOrigin: 'https://new.example', self: '/news/a/' }
  const r = matchLinks(
    ['https://www.old.example/news/a/#', 'https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fpartner.example%2Fx&data=1', 'https://https//press.example/story'],
    ['https://partner.example/x', 'https://press.example/story'],
    opts,
  )
  assert.deepEqual([r.missing, r.score], [[], 1])
  // A tag list merged into this list now goes to this page; «www.x.no» without https:// is that site.
  const merged = matchLinks(
    ['https://www.old.example/videos/tag/kenya/', 'https://www.old.example/videos/www.partner.no', 'https://www.old.example/videos/tag/gone/'],
    ['https://www.partner.no'],
    { oldOrigin: 'https://www.old.example', newOrigin: 'https://new.example', self: '/videos/', moved: new Map([['/videos', '/en/videos'], ['/videos/tag/kenya', '/en/videos']]) },
  )
  assert.deepEqual(merged.missing, ['https://www.old.example/videos/tag/gone/'])
})

test('a link to an old page that was already gone when crawled (404 or 410) is not a missing link', () => {
  const r = matchLinks(
    ['https://www.old.example/partners/fund/', 'https://www.old.example/news/a/', 'https://www.old.example/news/b/'],
    ['https://new.example/news/a'],
    { oldOrigin: 'https://www.old.example', newOrigin: 'https://new.example', dead: new Set(['/partners/fund']) },
  )
  assert.deepEqual([r.missing, r.score], [['https://www.old.example/news/b/'], 1 / 2])
})

test('meta: words of the title, the description, a share image and the canonical path', () => {
  const old = { title: 'About – Acme', description: 'We make things.', ogImage: 'https://o/og.jpg', canonical: 'https://old.example/about/' }
  assert.deepEqual(metaProblems(old, { title: 'About | Acme', description: 'We make things', ogImage: 'https://n/og.webp', canonical: 'https://new.example/about' }, { expectedPath: '/about' }), [])
  const p = metaProblems(old, { title: 'About', description: 'Other', canonical: 'https://new.example/en/about' }, { expectedPath: '/about' })
  assert.equal(p.length, 4)
  assert.match(p.join(' '), /title «About – Acme» is «About»/)
  assert.match(p.join(' '), /canonical is https:\/\/new.example\/en\/about, expected the path \/about/)
})

test('menu and footer items match by label and (moved) path', () => {
  const opts = { oldOrigin: 'https://old.example', newOrigin: 'https://new.example', moved: new Map([['/services', '/en/services']]) }
  const r = linkListScore(
    [{ label: 'Services', href: 'https://old.example/services' }, { label: 'Contact', href: 'https://old.example/contact' }],
    [{ label: 'Services', href: 'https://new.example/en/services' }, { label: 'Contact us', href: 'https://new.example/contact' }],
    opts,
  )
  assert.equal(r.score, 0.5)
  assert.deepEqual(r.missing, ['contact → site:/contact'])
})

test('bands cut both pages at the headings they share, in order', () => {
  const b = bands([{ text: 'A', y: 100 }, { text: 'B', y: 300 }], [{ text: 'A', y: 140 }, { text: 'B', y: 340 }], 500, 560)
  assert.deepEqual(b, [{ label: 'the top of the page', old: [0, 100], new: [0, 140] }, { label: 'A', old: [100, 300], new: [140, 340] }, { label: 'B', old: [300, 500], new: [340, 560] }])
  assert.deepEqual(bands([], [], 400, 420), [{ label: 'the top of the page', old: [0, 400], new: [0, 420] }])
})

test('identical screenshots score 1, different ones much lower', () => {
  const a = png(200, 300, [{ y: 50, h: 40 }])
  assert.equal(visualScore(a, a).similarity, 1)
  const b = png(200, 300, [{ y: 0, h: 300 }])
  assert.ok(visualScore(a, b).similarity < 0.2)
})

test('a section pushed down scores high, cut at the headings or lined up row by row', () => {
  // Old: a heading block at 100 and one at 300. New: everything 60 px lower (a taller header).
  const old = png(200, 500, [{ y: 100, h: 20 }, { y: 300, h: 20 }])
  const fresh = png(200, 560, [{ y: 160, h: 20 }, { y: 360, h: 20 }])
  const without = visualScore(old, fresh).similarity
  const withBands = visualScore(old, fresh, { oldBoxes: [{ text: 'A', y: 100 }, { text: 'B', y: 300 }], newBoxes: [{ text: 'A', y: 160 }, { text: 'B', y: 360 }] }).similarity
  assert.ok(withBands > 0.99, String(withBands))
  assert.ok(without > 0.99, String(without))
  // Moved further than rows line up by themselves (WINDOW) on a page as tall: the headings cut it right.
  const far = png(200, 500, [{ y: 250, h: 20 }, { y: 450, h: 20 }])
  assert.ok(visualScore(old, far).similarity < 0.95)
  assert.ok(visualScore(old, far, { oldBoxes: [{ text: 'A', y: 100 }, { text: 'B', y: 300 }], newBoxes: [{ text: 'A', y: 250 }, { text: 'B', y: 450 }] }).similarity > 0.99)
})

test('inside a band, content a few rows lower still lines up; the least alike band is named', () => {
  // No headings: one band. The new page has taller gaps (10 and 20 px) between the same blocks.
  const old = png(200, 600, [{ y: 100, h: 30 }, { y: 300, h: 30, x: 50, w: 60 }, { y: 480, h: 20 }])
  const fresh = png(200, 630, [{ y: 110, h: 30 }, { y: 320, h: 30, x: 50, w: 60 }, { y: 510, h: 20 }])
  const r = visualScore(old, fresh)
  assert.ok(r.similarity > 0.99, String(r.similarity))
  assert.deepEqual(r.bands.map((x) => x.label), ['the top of the page'])
  const named = visualScore(old, png(200, 600, [{ y: 100, h: 30 }, { y: 300, h: 30, x: 50, w: 60 }]), { oldBoxes: [{ text: 'Intro', y: 90 }, { text: 'Team', y: 400 }], newBoxes: [{ text: 'Intro', y: 90 }, { text: 'Team', y: 400 }] })
  assert.equal(named.bands[0].label, 'Team')
  assert.ok(named.bands[0].similarity < named.bands[1].similarity)
})

test('repeated content cannot stand in for itself: five cards where there were ten count', () => {
  const card = (n, gap) => Array.from({ length: n }, (_, i) => ({ y: 20 + i * gap, h: 30 }))
  const r = visualScore(png(100, 520, card(10, 50)), png(100, 270, card(5, 50)))
  assert.ok(r.similarity < 0.8, String(r.similarity))
})

test('wordDiff names the words missing and added, in the old and new spelling', () => {
  const d = wordDiff('<p>We build bridges across fjords. Founded in Bergen.</p>', '<p>We build Bridges across the fjords. Founded in Oslo in 1999.</p>')
  assert.deepEqual(d.missing, ['Bergen'])
  assert.deepEqual(d.extra, ['Oslo in 1999', 'the'])
  assert.deepEqual(wordDiff('same text', 'same text'), { missing: [], extra: [] })
  const long = Array.from({ length: 20 }, (_, i) => `w${i}`).join(' ')
  assert.deepEqual(wordDiff(`a ${long} b`, 'a b').missing, ['w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 …'])
})

test('missing height counts as different, and the diff image covers every band', () => {
  const r = visualScore(png(100, 200), png(100, 100))
  assert.equal(r.similarity, 1) // white padding on white: no differing pixels
  const dark = visualScore(png(100, 200, [{ y: 0, h: 200 }]), png(100, 100, [{ y: 0, h: 100 }]))
  assert.equal(Math.round(dark.similarity * 100) / 100, 0.5)
  assert.equal(PNG.sync.read(dark.diff).height, 200)
})
