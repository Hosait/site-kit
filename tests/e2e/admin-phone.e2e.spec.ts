import { expect, test, type Page } from '@playwright/test'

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

test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'the phone layout'))

test('the top bar fits a phone, with 44 px controls and the switches in the ☰ menu', async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page)

  for (const url of ['/admin/collections/site-settings', '/admin/globals/appearance', '/admin/collections/media']) {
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
