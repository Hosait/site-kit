import { expect, test, type Locator, type Page } from '@playwright/test'

import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

/**
 * The admin on a phone (the «mobile» project, a touch screen 412 px wide): pages fit the width, the
 * top bar's controls are 44 px with the language and «Enkel» switches in the ☰ menu, fields are at
 * 16 px so iOS does not zoom, lists show every column without sideways scrolling, the approval panel
 * is a tap away from the top of a long form, and the visual editor shows the panel a tab opens.
 */
async function signIn(page: Page) {
  const email = process.env.DEV_ADMIN_EMAIL
  const password = process.env.DEV_ADMIN_PASSWORD
  test.skip(!email || !password, 'run pnpm tsx scripts/dev-admin.ts first')
  await page.context().addCookies([{ name: 'payload-lng', value: 'nb', url: test.info().project.use.baseURL ?? 'http://localhost:3100' }])
  await page.goto('/admin/login')
  await page.getByLabel(/e-post|email/i).fill(email!)
  await page.getByLabel(/passord|password/i).fill(password!)
  await page.getByRole('button', { name: /logg inn|login/i }).click()
  await page.waitForURL(/\/admin\/?$/, { timeout: 90_000 })
}

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
const tall = async (control: Locator) => expect((await control.boundingBox())!.height, await control.evaluate((e) => e.outerHTML.slice(0, 120))).toBeGreaterThanOrEqual(44)

test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'the phone layout'))

test('the top bar fits a phone, with 44 px controls and the switches in the ☰ menu', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)

  for (const url of ['/admin/collections/site-settings', '/admin/globals/appearance', '/admin/collections/media', '/admin/account']) {
    await page.goto(url)
    await expect(page.locator('.app-header__account')).toBeVisible({ timeout: 30_000 })
    expect(await fits(page), `${url} is wider than the screen`).toBe(true)
  }

  for (const control of [page.locator('.nav-toggler:visible').first(), page.locator('.app-header__account'), page.getByRole('button', { name: 'Søk', exact: true })]) {
    const box = (await control.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)
  }

  // The switches are not in the top bar; they are in the menu.
  const english = { name: 'Bytt språket i administrasjonen til English' }
  await expect(page.locator('.app-header').getByRole('button', english)).toBeHidden()
  await expect(page.locator('.app-header').getByRole('switch')).toBeHidden()
  await page.locator('.nav-toggler:visible').first().click()
  const menu = page.locator('aside.nav')
  await expect(menu.getByRole('switch', { name: 'Enkel' })).toBeVisible()
  await menu.getByRole('switch', { name: 'Enkel' }).scrollIntoViewIfNeeded()
  await expect(menu.getByRole('button', english)).toBeInViewport()
  expect((await menu.getByRole('button', english).boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

test('fields are at 16 px, lists have no sideways scrolling, and approval is a tap away', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)

  // A list: the status column is on the screen.
  await page.goto('/admin/collections/pages')
  const status = page.locator('.table tbody td.cell-_status').first()
  await expect(status).toBeVisible({ timeout: 30_000 })
  expect((await status.boundingBox())!.x + (await status.boundingBox())!.width).toBeLessThanOrEqual(412)
  expect(await fits(page)).toBe(true)

  // The page form: every field at 16 px or more. (In «Enkel» a page's link opens the visual editor.)
  const href = await status.locator('xpath=..').locator('td.cell-title a').getAttribute('href')
  await page.goto(`/admin/collections/pages/${href!.match(/(\d+)$/)![1]}?form=1`)
  const title = page.getByRole('textbox', { name: /^Tittel/ })
  await expect(title).toBeVisible({ timeout: 30_000 })
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]), textarea, select')]
      .filter((e) => e.getBoundingClientRect().width > 0)
      .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16)
      .map((e) => e.getAttribute('name') ?? e.id),
  )
  expect(small).toEqual([])
  expect(await fits(page)).toBe(true)

  // «Godkjenning» sits after the whole form; the button at the bottom of the screen goes there.
  const jump = page.getByRole('button', { name: /^Godkjenning · / })
  await expect(jump).toBeVisible()
  await jump.click()
  await expect(page.getByRole('region', { name: 'Godkjenning og kommentarer' })).toBeInViewport()
  await expect(jump).toBeHidden()
})

test('the visual editor shows the panel a tab opens, and its preview has no cookie banner', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)
  await page.goto('/admin/collections/pages?limit=1')
  const href = await page.locator('.table tbody td.cell-title a').first().getAttribute('href')
  await page.goto(href!.replace('/collections/pages/', '/visual/pages/'))

  const add = page.getByRole('tab', { name: 'Legg til' })
  await expect(add).toBeVisible({ timeout: 60_000 })
  // The preview-size switch is for a large screen; on a phone the preview already is a phone.
  await expect(page.getByRole('group', { name: 'Forhåndsvis som' })).toBeHidden()
  await add.click()
  await expect(page.getByRole('tabpanel', { name: 'Legg til' })).toBeInViewport()

  // The preview is the site in draft mode: no banner over the page being edited.
  const preview = page.frameLocator('iframe[title="Forhåndsvisning av siden"]')
  await expect(preview.locator('main').first()).toBeVisible({ timeout: 60_000 })
  await expect(preview.getByRole('region', { name: 'Informasjonskapsler' })).toHaveCount(0)
})

test('on an empty page the editor says to tap, and «Stil» opens in view from an icon-only button', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)
  const slug = `phone-empty-${Date.now()}`
  const created = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, { data: { title: `Tom side ${slug}`, slug, site: DEFAULT_SITE, _status: 'draft' } })
  expect(created.ok()).toBeTruthy()
  const id = ((await created.json()) as { doc: { id: number } }).doc.id
  try {
    await page.goto(`/admin/visual/pages/${id}`)
    const empty = page.getByText('Siden er tom. Trykk på en seksjon under «Legg til» for å legge den til.')
    await expect(empty).toBeVisible({ timeout: 60_000 })
    expect(parseFloat(await empty.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(14)
    await expect(page.getByText(/^Siden er tom\. Dra/)).toBeHidden()
    await expect(page.getByText('Trykk på en seksjon for å legge den til under den valgte.')).toBeVisible()
    // Payload's rem is 12 px on a phone; the editor's text counts from 16 px instead, and the top bar keeps three rows.
    expect(parseFloat(await page.getByRole('link', { name: 'Sider' }).first().evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(14)
    expect((await page.locator('header').first().boundingBox())!.height).toBeLessThanOrEqual(150)
    await expect(page.getByText(/^Dra en seksjon inn på siden/)).toBeHidden()

    // «Stil» is an icon with its name for screen readers; its panel comes into view below the preview.
    const style = page.getByRole('button', { name: 'Stil', exact: true })
    expect((await style.boundingBox())!.width).toBeLessThan(80)
    await style.click()
    await expect(page.getByRole('heading', { name: 'Stil for hele nettstedet' })).toBeInViewport({ timeout: 30_000 })
  } finally {
    await page.request.delete(`/api/pages/${id}`)
  }
})

test('a form lists its fields by label, closed, and a submission reads as label and answer', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)
  const thanks = { root: { type: 'root', format: '', indent: 0, version: 1, direction: null, children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: null, children: [{ type: 'text', text: 'Takk', version: 1 }] }] } }
  const form = await page.request.post(`/api/forms?locale=${DEFAULT_LOCALE}`, {
    data: {
      title: `Telefontest ${Date.now()}`,
      confirmationMessage: thanks,
      fields: [
        { blockType: 'text', name: 'navn', label: 'Fullt navn', required: true },
        { blockType: 'email', name: 'epost', label: 'E-postadresse' },
        { blockType: 'checkbox', name: 'ok', label: 'Godtar vilkårene' },
      ],
    },
  })
  expect(form.ok(), await form.text()).toBeTruthy()
  const formId = ((await form.json()) as { doc: { id: number } }).doc.id
  let sentId: number | undefined
  try {
    const sent = await page.request.post('/api/form-submissions', {
      data: { form: formId, submissionData: [{ field: 'navn', value: 'Kari Nordmann' }, { field: 'epost', value: 'kari@example.com' }, { field: 'ok', value: 'true' }] },
    })
    expect(sent.ok(), await sent.text()).toBeTruthy()
    sentId = ((await sent.json()) as { doc: { id: number } }).doc.id

    await page.goto(`/admin/collections/forms/${formId}`)
    const rows = page.locator('.blocks-field__row')
    await expect(rows.first()).toBeVisible({ timeout: 30_000 })
    await expect(rows.first()).toContainText('Fullt navn')
    await expect(rows.nth(1)).toContainText('E-postadresse')
    await expect(page.getByText('Uten tittel')).toHaveCount(0)
    await expect(page.locator('#field-fields__0__label')).toBeHidden()
    await tall(page.locator('.toolbar-popup__button').first())
    expect(await fits(page)).toBe(true)

    await page.goto(`/admin/collections/form-submissions/${sentId}`)
    await expect(page.getByText('Kari Nordmann')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('Fullt navn')).toBeVisible()
    await expect(page.getByText('Godtar vilkårene')).toBeVisible()
    await expect(page.getByText('Ja', { exact: true })).toBeVisible()
    await expect(page.getByText(/Submission Data|Submission Datum/)).toHaveCount(0)
    await tall(page.locator('.relationship--single-value__drawer-toggler').first())
    expect(await fits(page)).toBe(true)
  } finally {
    if (sentId) await page.request.delete(`/api/form-submissions/${sentId}`)
    await page.request.delete(`/api/forms/${formId}`)
  }
})

test('analytics fits a phone, with «Søk» in its top bar and 44 px controls; list sort arrows are 44 px', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)
  await page.goto('/admin/analytics?tab=reports')
  await expect(page.getByRole('heading', { name: /^Månedsrapport/ })).toBeVisible({ timeout: 60_000 })
  expect(await fits(page), 'the reports tab is wider than the screen').toBe(true)
  await expect(page.locator('.app-header').getByRole('button', { name: 'Søk', exact: true })).toBeVisible()
  for (const control of await page.locator('form select, form button[type=submit]').all()) await tall(control)
  for (const link of (await page.locator('a[download]').all()).slice(0, 3)) await tall(link)
  await tall(page.getByRole('button', { name: 'Skriv ut / lagre som PDF' }))

  await page.goto('/admin/analytics?tab=conversions')
  await tall(page.getByRole('link', { name: 'Skjema → Innsendinger' }))
  await page.goto('/admin/analytics?tab=settings')
  await tall(page.getByRole('link', { name: 'Endre innstillinger' }))

  await page.goto('/admin/collections/pages')
  const arrow = page.locator('.sort-column__button').first()
  await expect(arrow).toBeVisible({ timeout: 30_000 })
  expect((await arrow.boundingBox())!.width).toBeGreaterThanOrEqual(44)
  await tall(arrow)
})
