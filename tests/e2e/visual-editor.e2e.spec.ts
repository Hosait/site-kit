import path from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

const IMAGE = path.resolve('tests/fixtures/media/hero.jpg')

/** The left panel's tabs: the page's sections («Seksjoner (n)»), or the library («Legg til»). */
const sectionsTab = (page: Page) => page.getByRole('tabpanel', { name: /^Seksjoner \(\d+\)$/ })
async function showTab(page: Page, tab: 'outline' | 'add') {
  await page.getByRole('tab', { name: tab === 'add' ? 'Legg til' : /^Seksjoner \(\d+\)$/ }).click()
}

async function signIn(page: Page, email = process.env.DEV_ADMIN_EMAIL!, password = process.env.DEV_ADMIN_PASSWORD!) {
  test.skip(!email || !password, 'run pnpm tsx scripts/dev-admin.ts first')
  await page.goto('/admin/login')
  await page.getByLabel(/e-post|email/i).fill(email)
  await page.getByLabel(/passord|password/i).fill(password)
  await page.getByRole('button', { name: /logg inn|login/i }).click()
  await page.getByRole('link', { name: /sider|pages/i }).first().waitFor({ timeout: 90_000 })
}

async function draftPage(page: Page, slug: string) {
  const res = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, {
    data: {
      title: `Visuell test ${slug}`,
      slug,
      site: DEFAULT_SITE,
      _status: 'draft',
      layout: [{ blockType: 'hero', variant: 'text', heading: 'Første overskrift', text: 'En ingress.' }],
    },
  })
  expect(res.ok()).toBeTruthy()
  return ((await res.json()) as { doc: { id: number } }).doc.id
}

test('the visual editor adds, moves and edits sections, replaces an image, saves a draft and publishes', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  // The dev server compiles the admin and the page on first visit, which can take over a minute.
  test.setTimeout(240_000)
  await signIn(page)
  const slug = `visuell-${Date.now()}`
  const id = await draftPage(page, slug)
  const status = page.locator('header').getByRole('status')
  let mediaId: number | undefined

  try {
    await page.goto(`/admin/visual/pages/${id}`)
    const frame = page.frameLocator('iframe[title="Forhåndsvisning av siden"]')
    await expect(frame.getByRole('heading', { name: 'Første overskrift' })).toBeVisible({ timeout: 120_000 })

    // The editor has the page's sections before anything is added.
    await expect(sectionsTab(page).getByRole('listitem')).toHaveCount(1)

    // Add: drag «Sitat» from the library («Legg til») onto the page, below the hero.
    await showTab(page, 'add')
    const iframe = page.locator('iframe[title="Forhåndsvisning av siden"]')
    const box = (await iframe.boundingBox())!
    await page.locator('[data-block="quote"]').scrollIntoViewIfNeeded()
    const card = (await page.locator('[data-block="quote"]').boundingBox())!
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2)
    await page.mouse.down()
    await page.mouse.move(card.x + card.width / 2 + 30, card.y + card.height / 2, { steps: 5 })
    await expect(page.getByTestId('vb-drop-layer')).toBeVisible()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 20, { steps: 10 })
    await page.mouse.up()
    await expect(frame.getByText('Et godt sitat fra en fornøyd kunde.')).toBeVisible({ timeout: 30_000 })
    await showTab(page, 'outline')
    const outline = sectionsTab(page).getByRole('listitem')
    await expect(outline).toHaveCount(2)
    await expect(outline.nth(1)).toContainText('Sitat')

    // Reorder: the new section is selected; move it above the hero.
    await page.getByRole('toolbar', { name: 'Valgt seksjon' }).getByRole('button', { name: 'Flytt opp' }).click()
    await expect(outline.nth(0)).toContainText('Sitat')
    await expect(status).toHaveText('Utkast lagret', { timeout: 30_000 })

    // Edit text on the page: click the heading, replace it, press Enter.
    await expect(page.getByText('Oppdaterer forhåndsvisningen …')).toBeHidden()
    await frame.getByRole('heading', { name: 'Første overskrift' }).click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('Ny overskrift fra testen')
    await page.keyboard.press('Enter')
    await expect(status).toHaveText('Utkast lagret', { timeout: 30_000 })
    await expect(outline.nth(1)).toContainText('Ny overskrift fra testen')

    // Replace an image: the quote's portrait, from the settings panel.
    await outline.nth(0).getByRole('button', { name: /Sitat/ }).click()
    await page.getByLabel('Last opp nytt bilde: Portrett').setInputFiles(IMAGE)
    await expect(status).toHaveText('Utkast lagret', { timeout: 30_000 })
    await expect(frame.locator('[data-vb-block="0"] img')).toBeVisible({ timeout: 30_000 })
    const draft = await (await page.request.get(`/api/pages/${id}?draft=true&depth=0&locale=${DEFAULT_LOCALE}`)).json()
    mediaId = draft.layout[0].image
    expect(draft.layout.map((b: { blockType: string }) => b.blockType)).toEqual(['quote', 'hero'])
    expect(draft.layout[1].heading).toBe('Ny overskrift fra testen')
    expect(typeof mediaId).toBe('number')

    // Undo and redo the image.
    await page.getByRole('button', { name: 'Angre' }).click()
    await expect(status).toHaveText('Utkast lagret', { timeout: 30_000 })
    await page.getByRole('button', { name: 'Gjør om' }).click()
    await expect(status).toHaveText('Utkast lagret', { timeout: 30_000 })

    // The mobile preview is narrow.
    await page.getByRole('button', { name: 'Mobil' }).click()
    await expect.poll(async () => (await iframe.boundingBox())?.width).toBeLessThan(400)
    await page.getByRole('button', { name: 'Stor skjerm' }).click()

    // A draft is not public.
    const visitor = await (await browser.newContext()).newPage()
    expect((await visitor.goto(`/${DEFAULT_LOCALE}/${slug}`))?.status()).toBe(404)

    // The editor's own UI meets WCAG 2.1 AA (the page in the frame is checked by pnpm qa:axe).
    const axe = await new AxeBuilder({ page }).exclude('iframe').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])

    // Publish; the public page shows the same sections, text and image.
    await page.getByRole('button', { name: 'Publiser' }).click()
    await expect(status).toHaveText('Publisert', { timeout: 30_000 })
    await expect(async () => {
      expect((await visitor.goto(`/${DEFAULT_LOCALE}/${slug}`))?.status()).toBe(200)
    }).toPass({ timeout: 20_000 })
    await expect(visitor.getByRole('heading', { name: 'Ny overskrift fra testen' })).toBeVisible()
    const html = await visitor.content()
    expect(html.indexOf('Et godt sitat fra en fornøyd kunde.')).toBeGreaterThan(-1)
    expect(html.indexOf('Et godt sitat fra en fornøyd kunde.')).toBeLessThan(html.indexOf('Ny overskrift fra testen'))
    await expect(visitor.locator('main img[src*="/api/media/file/hero"]').first()).toBeVisible()
    await visitor.context().close()
  } finally {
    await page.request.delete(`/api/pages/${id}`)
    if (mediaId) await page.request.delete(`/api/media/${mediaId}`)
  }
})

test('pages open in the visual editor, from the list too, and all fields are one click away', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  test.setTimeout(180_000)
  await signIn(page)
  const slug = `visuell-${Date.now()}`
  const id = await draftPage(page, slug)
  let created = 0
  try {
    await page.goto(`/admin/collections/pages?search=${slug}`)
    await expect(page.getByRole('link', { name: `Visuell test ${slug}` })).toHaveAttribute('href', new RegExp(`/admin/visual/pages/${id}$`), { timeout: 60_000 })
    await page.goto(`/admin/collections/pages/${id}`)
    await page.waitForURL(new RegExp(`/admin/visual/pages/${id}$`), { timeout: 90_000 })
    await page.getByRole('link', { name: 'Alle felt' }).click()
    await page.waitForURL(new RegExp(`/admin/collections/pages/${id}\\?form=1$`))
    await expect(page.getByRole('link', { name: 'Visuell redigering' })).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(1500)
    expect(page.url()).toContain('form=1')
    // «Ny side»: the title first (admin-roles.e2e.spec.ts), then the new page opens in the visual editor too.
    await page.goto('/admin/collections/pages/create')
    await page.getByLabel('Tittel').fill(`Ny ${slug}`)
    await page.getByRole('button', { name: 'Lag siden' }).click()
    await page.waitForURL(/\/admin\/visual\/pages\/\d+$/, { timeout: 90_000 })
    created = Number(page.url().split('/').pop())
    await expect(page.getByLabel('Sidetittel')).toBeVisible({ timeout: 60_000 })
  } finally {
    await page.request.delete(`/api/pages/${id}`)
    if (created) await page.request.delete(`/api/pages/${created}`)
  }
})

test('comments are pinned on the page: write on a section, see the pin, resolve it; reviewers comment there too', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  test.setTimeout(180_000)
  await signIn(page)
  const id = await draftPage(page, `kommentar-${Date.now()}`)
  const email = `leser-${Date.now()}@site.localhost`
  const password = `Leser-${Date.now()}-godkjenner`
  const res = await page.request.post('/api/users', { data: { email, password, name: 'Leser', role: 'reviewer' } })
  expect(res.ok(), await res.text()).toBeTruthy()
  const userId = ((await res.json()) as { doc: { id: number } }).doc.id
  const reviewer = await (await browser.newContext()).newPage()
  try {
    await page.goto(`/admin/visual/pages/${id}`)
    const frame = page.frameLocator('iframe[title="Forhåndsvisning av siden"]')
    await expect(frame.getByRole('heading', { name: 'Første overskrift' })).toBeVisible({ timeout: 120_000 })

    // «Kommenter» on the selected section opens «Kommentarer» about that section.
    await frame.getByRole('heading', { name: 'Første overskrift' }).click()
    await page.getByRole('toolbar', { name: 'Valgt seksjon' }).getByRole('button', { name: 'Kommenter seksjonen' }).click()
    await expect(page.getByRole('tab', { name: 'Kommentarer (0)' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByLabel('Gjelder')).toHaveValue(/.+/)
    await page.getByLabel('Ny kommentar').fill('Kan overskriften bli kortere?')
    await page.getByRole('button', { name: 'Kommenter', exact: true }).click()

    // The pin on the section, and the thread in the panel.
    const pin = page.getByRole('button', { name: '1 kommentarer på seksjon 1' })
    await expect(pin).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('tab', { name: 'Kommentarer (1)' })).toBeVisible()
    await expect(page.locator('#vb-comments').getByText('Kan overskriften bli kortere?')).toBeVisible()

    // A reviewer cannot edit, but sees the pin and comments beside the page.
    await signIn(reviewer, email, password)
    await reviewer.goto(`/admin/visual/pages/${id}`)
    await expect(reviewer.frameLocator('iframe[title="Forhåndsvisning av siden"]').getByRole('heading', { name: 'Første overskrift' })).toBeVisible({ timeout: 120_000 })
    await reviewer.getByRole('button', { name: '1 kommentarer på seksjon 1' }).click()
    await reviewer.getByLabel('Ny kommentar').fill('Enig, gjerne halvparten.')
    await reviewer.getByRole('button', { name: 'Kommenter', exact: true }).click()
    await expect(reviewer.getByRole('button', { name: '2 kommentarer på seksjon 1' })).toBeVisible({ timeout: 30_000 })

    // Resolved threads lose their pin and move under «Løste».
    await page.reload()
    await expect(page.getByRole('button', { name: '2 kommentarer på seksjon 1' })).toBeVisible({ timeout: 120_000 })
    await page.getByRole('tab', { name: 'Kommentarer (2)' }).click()
    await page.locator('#vb-comments').getByRole('button', { name: 'Løst' }).first().click()
    await expect(page.getByRole('button', { name: '1 kommentarer på seksjon 1' })).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('#vb-comments').getByText('Løste (1)')).toBeVisible()
  } finally {
    await reviewer.context().close()
    await page.request.delete(`/api/comments?where[doc.value][equals]=${id}`)
    await page.request.delete(`/api/users/${userId}`)
    await page.request.delete(`/api/pages/${id}`)
  }
})

test('a release publishes pages together, every language, all or nothing; a time plans it', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  test.setTimeout(180_000)
  await signIn(page)
  const stamp = Date.now()
  const a = await draftPage(page, `utgivelse-a-${stamp}`)
  const b = await draftPage(page, `utgivelse-b-${stamp}`)
  const c = await draftPage(page, `utgivelse-c-${stamp}`)
  // Page a has an English draft too: a release publishes every language.
  expect((await page.request.patch(`/api/pages/${a}?locale=en&draft=true`, { data: { title: 'Release test in English' } })).ok()).toBeTruthy()
  // A draft that cannot be published: a page needs a title.
  const made = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, { data: { slug: `utgivelse-uten-tittel-${stamp}`, site: DEFAULT_SITE, _status: 'draft' } })
  expect(made.ok(), await made.text()).toBeTruthy()
  const bad = ((await made.json()) as { doc: { id: number } }).doc.id
  const releases: number[] = []
  const live = async (id: number, locale: string = DEFAULT_LOCALE) => (await (await page.request.get(`/api/pages/${id}?depth=0&locale=${locale}`)).json()) as { _status?: string; title?: string }
  try {
    // «Legg i utgivelse» in the visual editor starts a release named after the page.
    await page.goto(`/admin/visual/pages/${a}`)
    await page.getByLabel('Legg i utgivelse').selectOption({ label: 'Ny utgivelse' })
    const link = page.getByRole('link', { name: `I utgivelsen «Utgivelse: Visuell test utgivelse-a-${stamp}»` })
    await expect(link).toBeVisible({ timeout: 30_000 })
    const rid = Number((await link.getAttribute('href'))!.split('/').pop())
    releases.push(rid)
    const release = (await (await page.request.get(`/api/releases/${rid}?depth=0`)).json()) as { items: { relationTo: string; value: number }[]; status: string }
    expect(release.status).toBe('open')
    expect((await page.request.patch(`/api/releases/${rid}`, { data: { items: [...release.items, { relationTo: 'pages', value: b }] } })).ok()).toBeTruthy()

    // The release lists both as unpublished, and publishes them together.
    await page.goto(`/admin/collections/releases/${rid}`)
    await expect(page.getByText('Upubliserte endringer')).toHaveCount(2, { timeout: 60_000 })
    await page.getByRole('button', { name: 'Publiser utgivelsen nå' }).click()
    await expect(page.getByText('Ingen endringer')).toHaveCount(2, { timeout: 60_000 })
    expect(((await (await page.request.get(`/api/releases/${rid}?depth=0`)).json()) as { status: string }).status).toBe('published')
    expect((await live(a))._status).toBe('published')
    expect((await live(b))._status).toBe('published')
    expect((await live(a, 'en')).title).toBe('Release test in English')

    // All or nothing: one page that cannot be published, and none of the release is.
    const failing = ((await (await page.request.post('/api/releases', { data: { title: `Feiler ${stamp}`, items: [{ relationTo: 'pages', value: c }, { relationTo: 'pages', value: bad }] } })).json()) as { doc: { id: number } }).doc.id
    releases.push(failing)
    const out = await page.request.post(`/api/releases/${failing}/publish`)
    expect(out.status()).toBe(409)
    expect(((await out.json()) as { message: string }).message).toContain('Ingenting ble publisert')
    expect(((await (await page.request.get(`/api/releases/${failing}?depth=0`)).json()) as { status: string }).status).toBe('failed')
    expect((await live(c))._status).toBe('draft')

    // A time in the past is refused; a time ahead plans the release.
    expect((await page.request.patch(`/api/releases/${failing}`, { data: { publishAt: new Date(Date.now() - 60_000).toISOString() } })).status()).toBe(400)
    const planned = await page.request.patch(`/api/releases/${failing}`, { data: { publishAt: new Date(Date.now() + 86_400_000).toISOString() } })
    expect(((await planned.json()) as { doc: { status: string } }).doc.status).toBe('scheduled')
  } finally {
    for (const id of releases) await page.request.delete(`/api/releases/${id}`)
    for (const id of [a, b, c, bad]) await page.request.delete(`/api/pages/${id}`)
  }
})

/* «Fri plassering» (Phase 9). In this file so its sign-ins never overlap the tests above:
   Payload rewrites a user's whole session list on each sign-in, so parallel sign-ins can drop one. */

const item = (kind: string, place: { x: number; y: number; w: number; h: number }, extra: Record<string, unknown> = {}) => ({ kind, ...place, ...extra })

/** The visible freeform elements in DOM order, as text (shapes have none). */
const visibleOrder = (p: Page) =>
  p.locator('.ff-grid > .ff-item').evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== 'none' && el.textContent?.trim()).map((el) => el.textContent!.trim()))

test('«Fri plassering»: place, move and resize on the grid, by pointer and keyboard, then publish', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  test.setTimeout(240_000)
  await signIn(page)
  const slug = `fri-${Date.now()}`
  const created = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, {
    data: {
      title: `Fri plassering ${slug}`,
      slug,
      site: DEFAULT_SITE,
      _status: 'draft',
      layout: [
        {
          blockType: 'freeform',
          rowHeight: 'm',
          items: [
            item('text', { x: 1, y: 1, w: 6, h: 2 }, { text: 'Overskrift fri', textStyle: 'heading' }),
            item('text', { x: 1, y: 3, w: 6, h: 2 }, { text: 'Brødtekst fri' }),
            item('button', { x: 7, y: 1, w: 3, h: 1 }, { link: { type: 'custom', url: '/', label: 'Knapp fri', appearance: 'primary' } }),
            item('shape', { x: 7, y: 2, w: 6, h: 4 }, { shapeColor: 'tint', hideOnMobile: true }),
          ],
        },
      ],
    },
  })
  expect(created.ok(), await created.text()).toBeTruthy()
  const id = ((await created.json()) as { doc: { id: number } }).doc.id
  const status = page.locator('header').getByRole('status')
  const draft = async () => {
    const doc = await (await page.request.get(`/api/pages/${id}?draft=true&depth=0&locale=${DEFAULT_LOCALE}`)).json()
    return doc.layout[0].items as { kind: string; text?: string; x: number; y: number; w: number; h: number; mobileOrder?: number | null }[]
  }
  const settled = async () => {
    await expect(status).toHaveText('Utkast lagret', { timeout: 30_000 })
    await expect(page.getByText('Oppdaterer forhåndsvisningen …')).toBeHidden()
  }

  try {
    await page.goto(`/admin/visual/pages/${id}`)
    const frame = page.frameLocator('iframe[title="Forhåndsvisning av siden"]')
    await expect(frame.getByRole('heading', { name: 'Overskrift fri' })).toBeVisible({ timeout: 120_000 })
    await sectionsTab(page).getByRole('button', { name: /^1\. Fri plassering/ }).click()
    const grip = page.getByRole('button', { name: 'Flytt Tekst 1: Overskrift fri', exact: true })
    await expect(grip).toBeVisible()

    // The grid's column step in the editor's coordinates (the frame is not scaled).
    const step = await frame.locator('.ff-grid').evaluate((g) => {
      const cs = getComputedStyle(g)
      const gap = parseFloat(cs.columnGap)
      return { col: (g.getBoundingClientRect().width - 11 * gap) / 12 + gap, row: parseFloat(cs.gridAutoRows) + parseFloat(cs.rowGap) }
    })
    const drag = async (name: string, dx: number, dy: number) => {
      const b = (await page.getByRole('button', { name, exact: true }).boundingBox())!
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2 + dx / 2, b.y + b.height / 2 + dy / 2, { steps: 4 })
      await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 4 })
      await page.mouse.up()
      await settled()
    }

    // Move by pointer: two columns right.
    await drag('Flytt Tekst 1: Overskrift fri', step.col * 2, 0)
    // Resize by pointer: one column wider and one row taller.
    await drag('Endre størrelse på Tekst 2: Brødtekst fri', step.col, step.row)
    let items = await draft()
    expect(items[0]).toMatchObject({ x: 3, y: 1, w: 6, h: 2 })
    expect(items[1]).toMatchObject({ x: 1, y: 3, w: 7, h: 3 })

    // Place a new element, then move and resize it with the keyboard.
    await page.getByRole('complementary', { name: 'Innstillinger' }).getByRole('button', { name: 'Tekst', exact: true }).click()
    await settled()
    const newGrip = page.getByRole('button', { name: 'Flytt Tekst 5: Ny tekst', exact: true })
    await newGrip.focus()
    await page.keyboard.press('ArrowRight')
    await settled()
    await expect(newGrip).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await settled()
    await page.keyboard.press('Shift+ArrowDown')
    await settled()
    items = await draft()
    expect(items[4]).toMatchObject({ kind: 'text', text: 'Ny tekst', x: 3, y: 6, w: 6, h: 3 })

    // Mobile order: the body text moves up two places, above the button.
    for (let n = 0; n < 2; n++) {
      await page.getByRole('button', { name: 'Flytt Tekst 2: Brødtekst fri opp på mobil' }).click()
      await settled()
    }

    // The editor's own UI meets WCAG 2.1 AA with the grid handles showing.
    const axeEditor = await new AxeBuilder({ page }).exclude('iframe').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(axeEditor.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])

    await page.getByRole('button', { name: 'Publiser' }).click()
    await expect(status).toHaveText('Publisert', { timeout: 30_000 })

    // The public page: elements at their grid cells on a large screen …
    const visitor = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
    await expect(async () => {
      expect((await visitor.goto(`/${DEFAULT_LOCALE}/${slug}`))?.status()).toBe(200)
    }).toPass({ timeout: 20_000 })
    const area = (text: string) =>
      visitor.locator('.ff-item', { hasText: text }).evaluate((el) => {
        const cs = getComputedStyle(el)
        return `${cs.gridRowStart} / ${cs.gridColumnStart} / ${cs.gridRowEnd} / ${cs.gridColumnEnd}`
      })
    expect(await area('Overskrift fri')).toBe('1 / 3 / span 2 / span 6')
    expect(await area('Brødtekst fri')).toBe('3 / 1 / span 3 / span 7')
    expect(await area('Ny tekst')).toBe('6 / 3 / span 3 / span 6')

    // … and stacked in the mobile order on a phone, which is also the DOM (screen reader) order.
    await visitor.setViewportSize({ width: 390, height: 844 })
    expect(await visibleOrder(visitor)).toEqual(['Overskrift fri', 'Brødtekst fri', 'Knapp fri', 'Ny tekst'])
    await expect(visitor.locator('.ff-shape')).toBeHidden()

    // A demo freeform page passes axe and is usable by keyboard.
    await visitor.setViewportSize({ width: 1440, height: 900 })
    const axe = await new AxeBuilder({ page: visitor }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    let reached = false
    for (let n = 0; n < 40 && !reached; n++) {
      await visitor.keyboard.press('Tab')
      reached = (await visitor.evaluate(() => document.activeElement?.textContent?.trim())) === 'Knapp fri'
    }
    expect(reached, 'the button is reachable with Tab').toBe(true)
    await visitor.context().close()
  } finally {
    await page.request.delete(`/api/pages/${id}`)
  }
})

test('saved sections («Lagrede seksjoner») show in the library and are inserted as a copy', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  test.setTimeout(180_000)
  await signIn(page)
  const id = await draftPage(page, `lagret-${Date.now()}`)
  const name = `Lagret ${Date.now()}`
  const res = await page.request.post(`/api/sectionPresets?locale=${DEFAULT_LOCALE}`, {
    data: { name, site: DEFAULT_SITE, block: [{ blockType: 'cta', heading: 'Fra en lagret seksjon', text: 'Gjenbrukt tekst.' }] },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const presetId = ((await res.json()) as { doc: { id: number } }).doc.id
  try {
    await page.goto(`/admin/visual/pages/${id}`)
    const outline = sectionsTab(page).getByRole('listitem')
    await expect(outline).toHaveCount(1, { timeout: 120_000 })
    await showTab(page, 'add')
    await page.getByRole('button', { name }).click()
    await showTab(page, 'outline')
    await expect(outline).toHaveCount(2)
    await expect(outline.nth(1)).toContainText('Fra en lagret seksjon')
    await expect(page.locator('header').getByRole('status')).toHaveText('Utkast lagret', { timeout: 30_000 })
    await expect(page.frameLocator('iframe[title="Forhåndsvisning av siden"]').getByRole('heading', { name: 'Fra en lagret seksjon' })).toBeVisible({ timeout: 30_000 })
    const draft = await (await page.request.get(`/api/pages/${id}?draft=true&depth=0&locale=${DEFAULT_LOCALE}`)).json()
    expect(draft.layout[1]).toMatchObject({ blockType: 'cta', heading: 'Fra en lagret seksjon' })
  } finally {
    await page.request.delete(`/api/sectionPresets/${presetId}`)
    await page.request.delete(`/api/pages/${id}`)
  }
})

test('an editor sends the page for approval from the visual editor; only publishers see «Publiser»', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  test.setTimeout(180_000)
  await signIn(page)
  const id = await draftPage(page, `godkjenning-${Date.now()}`)
  const email = `redaktor-${Date.now()}@site.localhost`
  const password = `Redaktor-${Date.now()}-utkast`
  const res = await page.request.post('/api/users', { data: { email, password, name: 'Redaktør', role: 'editor' } })
  expect(res.ok(), await res.text()).toBeTruthy()
  const userId = ((await res.json()) as { doc: { id: number } }).doc.id
  const editor = await (await browser.newContext()).newPage()
  try {
    await signIn(editor, email, password)
    await editor.goto(`/admin/visual/pages/${id}`)
    const frame = editor.frameLocator('iframe[title="Forhåndsvisning av siden"]')
    await expect(frame.getByRole('heading', { name: 'Første overskrift' })).toBeVisible({ timeout: 120_000 })
    await expect(sectionsTab(editor).getByRole('listitem')).toHaveCount(1)
    await expect(editor.getByRole('button', { name: 'Publiser' })).toHaveCount(0)
    await expect(frame.locator('[data-vb-text]').first()).toBeAttached()

    await frame.getByRole('heading', { name: 'Første overskrift' }).click()
    await editor.keyboard.press('ControlOrMeta+A')
    await editor.keyboard.type('Til godkjenning')
    await editor.keyboard.press('Enter')
    await editor.getByRole('button', { name: 'Send til godkjenning' }).click()
    const status = editor.locator('header').getByRole('status')
    await expect(status).toContainText('Sendt til godkjenning', { timeout: 30_000 })

    const doc = await (await page.request.get(`/api/pages/${id}?draft=true&depth=0&locale=${DEFAULT_LOCALE}`)).json()
    expect(doc.workflow).toBe('in-review')
    expect(doc.layout[0].heading, 'the pending edit was saved before sending').toBe('Til godkjenning')
    expect(doc._status).toBe('draft')
  } finally {
    await editor.context().close()
    await page.request.delete(`/api/users/${userId}`)
    await page.request.delete(`/api/pages/${id}`)
  }
})

test('a long word in a section does not widen the side panels: the outline and the comment form stay inside', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the editor is checked on desktop')
  await signIn(page)
  // An address or a long word with no place to break, as in a section whose text is a file name.
  const long = `/api/media/file/${'hjemmesidevideoplakat-'.repeat(5)}.jpg`
  const res = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, {
    data: { title: `Lang tekst ${Date.now()}`, slug: `lang-tekst-${Date.now()}`, site: DEFAULT_SITE, _status: 'draft', layout: [{ blockType: 'hero', variant: 'text', heading: long, text: 'En ingress.' }] },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const id = ((await res.json()) as { doc: { id: number } }).doc.id
  const overflowing = () => page.locator('aside').evaluateAll((asides) => asides.filter((a) => a.scrollWidth > a.clientWidth + 1).length)
  try {
    await page.goto(`/admin/visual/pages/${id}`)
    await expect(page.getByRole('tab', { name: /^Seksjoner \(\d+\)$/ })).toBeVisible({ timeout: 120_000 })
    await expect(sectionsTab(page).getByText(/hjemmesidevideoplakat/)).toBeVisible()
    expect(await overflowing()).toBe(0)
    // The arrows that move a section stay in view.
    await expect(sectionsTab(page).getByRole('button', { name: /^Flytt «.+» ned$/ })).toBeInViewport()
    await page.getByRole('tab', { name: /^Kommentarer \(\d+\)$/ }).click()
    await expect(page.getByRole('button', { name: 'Kommenter', exact: true })).toBeInViewport()
    expect(await overflowing()).toBe(0)
  } finally {
    await page.request.delete(`/api/pages/${id}`)
  }
})
