import { expect, test, type Page } from '@playwright/test'

// «Søk» in the admin's top bar (src/components/admin/AdminSearch.tsx, src/lib/search/admin.ts).
async function signIn(page: Page, email = process.env.DEV_ADMIN_EMAIL!, password = process.env.DEV_ADMIN_PASSWORD!) {
  test.skip(!email || !password, 'run pnpm tsx scripts/dev-admin.ts first')
  await page.goto('/admin/login')
  await page.getByLabel(/e-post|email/i).fill(email)
  await page.getByLabel(/passord|password/i).fill(password)
  await page.getByRole('button', { name: /logg inn|login/i }).click()
  await page.getByRole('link', { name: /sider|pages/i }).first().waitFor({ timeout: 90_000 })
}

test('the admin search finds a page by its title and by its text, and opens it for editing', async ({ page, context, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop', 'one device is enough')
  await context.addCookies([{ name: 'payload-lng', value: 'nb', url: baseURL! }])
  await signIn(page)
  await page.goto('/admin')

  const open = page.getByRole('button', { name: 'Søk', exact: true })
  expect((await open.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await open.click()
  const dialog = page.getByRole('dialog', { name: 'Søk i innholdet' })
  const box = dialog.getByRole('searchbox', { name: 'Søk i innholdet' })
  await expect(box).toBeFocused()

  // By the words in its text: the snippet marks them.
  await box.fill('personvernerklæring')
  await expect(dialog.getByRole('link', { name: /Personvern/ })).toBeVisible({ timeout: 30_000 })
  await expect(dialog.locator('mark').first()).toBeVisible()
  // Long titles and addresses wrap: the list never scrolls sideways (the top bar sets nowrap).
  expect(await dialog.locator('a[data-hit] span').first().evaluate((s) => getComputedStyle(s).whiteSpace)).toBe('normal')
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(1)

  // By its title; the arrow key reaches the hit, and Enter opens the page in the visual editor.
  await box.fill('Rådgivning')
  const hit = dialog.getByRole('link', { name: /Rådgivning/ }).first()
  await expect(hit).toBeVisible({ timeout: 30_000 })
  await expect(hit).toHaveAttribute('href', /\/admin\/visual\/pages\/\d+$/)
  await box.press('ArrowDown')
  await expect(hit).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/admin\/visual\/pages\/\d+/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Rådgivning', { timeout: 30_000 })

  // Ctrl K opens it from any page with the top bar (retried until it has hydrated); Esc closes it.
  await page.goBack()
  await expect(async () => {
    await page.keyboard.press('Control+k')
    await expect(dialog).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 30_000 })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})
