import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * The admin on a tablet (the «tablet» project, an iPad 810 px wide with touch): Payload's narrow
 * layout makes its text 12 px and the kit's touch rules apply, but the phone rules (≤ 768 px) do not.
 * Pages fit the width with a long title in the crumbs, short controls are 44 px both ways, the
 * visual editor's text is 14 px, and no kit text is under 12 px.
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

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= 810 && window.innerWidth <= 810)
const px = async (l: Locator) => parseFloat(await l.evaluate((e) => getComputedStyle(e).fontSize))
const box = async (l: Locator) => (await l.boundingBox())!

test.beforeEach(({}, info) => test.skip(info.project.name !== 'tablet', 'the tablet layout'))

test('pages fit a tablet, with the crumbs giving way to the top bar buttons', async ({ page }) => {
  test.setTimeout(120_000)
  page.setDefaultTimeout(30_000)
  await signIn(page)
  for (const url of ['/admin/collections/site-settings', '/admin/account', '/admin/globals/appearance', '/admin/page-tree', '/admin/analytics?tab=reports']) {
    await page.goto(url)
    await expect(page.locator('.app-header__account')).toBeVisible()
    await expect(page.locator('main, .template-default__wrap').first()).toBeVisible()
    expect(await fits(page), `${url} is wider than the screen`).toBe(true)
    const account = await box(page.locator('.app-header__account'))
    expect(account.x + account.width, `${url}: the account button is past the edge`).toBeLessThanOrEqual(810)
  }
})

test('short controls are 44 px both ways and kit text is 12 px or more', async ({ page }) => {
  test.setTimeout(120_000)
  page.setDefaultTimeout(30_000)
  await signIn(page)

  await page.goto('/admin/page-tree')
  const title = page.locator('[class*="pageTree-module"][class*="title"]').first()
  expect((await box(title)).height).toBeGreaterThanOrEqual(44)
  expect(await px(page.locator('[class*="pageTree-module"][class*="path"]').first())).toBeGreaterThanOrEqual(12)

  await page.goto('/admin/globals/appearance')
  for (const tab of (await page.locator('.tabs-field__tab-button').all()).slice(0, 6)) {
    const b = await box(tab)
    expect(Math.min(b.width, b.height), await tab.innerText()).toBeGreaterThanOrEqual(44)
  }

  await page.goto('/admin/new-page')
  expect((await box(page.getByRole('link', { name: 'Avbryt' }))).width).toBeGreaterThanOrEqual(44)
})

test('the visual editor is at 14 px, its hints at 13 px and nothing under 12 px', async ({ page }) => {
  test.setTimeout(120_000)
  page.setDefaultTimeout(30_000)
  await signIn(page)
  await page.goto('/admin/collections/pages?limit=1')
  const href = await page.locator('.table tbody a[href*="/pages/"]').first().getAttribute('href')
  await page.goto(`/admin/visual/pages/${href!.match(/(\d+)$/)![1]}`)
  const add = page.getByRole('tab', { name: 'Legg til' })
  await expect(add).toBeVisible({ timeout: 60_000 })
  await add.click()

  expect(await px(page.getByRole('link', { name: 'Sider' }).first())).toBeGreaterThanOrEqual(14)
  expect(await px(page.getByText('Trykk på en seksjon for å legge den til under den valgte.'))).toBeGreaterThanOrEqual(13)
  const tiny = await page.evaluate(() => {
    const out: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement
      if (!el || !walker.currentNode.textContent?.trim() || !el.getBoundingClientRect().width) continue
      if (parseFloat(getComputedStyle(el).fontSize) < 12) out.push(`${el.className}: ${walker.currentNode.textContent.trim().slice(0, 30)}`)
    }
    return out
  })
  expect(tiny).toEqual([])
})
