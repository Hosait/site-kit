import { expect, test, type Page } from '@playwright/test'

import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

/** The admin's lists: one status column for pages and articles, and the media library as a grid. */
async function signIn(page: Page, email = process.env.DEV_ADMIN_EMAIL!, password = process.env.DEV_ADMIN_PASSWORD!) {
  test.skip(!email || !password, 'run pnpm tsx scripts/dev-admin.ts first')
  await page.goto('/admin/login')
  await page.getByLabel(/e-post|email/i).fill(email)
  await page.getByLabel(/passord|password/i).fill(password)
  await page.getByRole('button', { name: /logg inn|login/i }).click()
  await page.getByRole('link', { name: /sider|pages/i }).first().waitFor({ timeout: 90_000 })
}

test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop', 'one device is enough')
  await context.addCookies([{ name: 'payload-lng', value: 'nb', url: baseURL! }])
})

test('the page list says in one column whether a page is live, has unpublished changes and where it is in the approval flow', async ({ page }) => {
  await signIn(page)
  const slug = `status-${Date.now()}`
  const created = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, {
    data: { title: `Statustest ${slug}`, slug, site: DEFAULT_SITE, _status: 'draft' },
  })
  expect(created.ok()).toBeTruthy()
  const id = ((await created.json()) as { doc: { id: number } }).doc.id

  const status = async () => {
    await page.goto(`/admin/collections/pages?where[id][equals]=${id}`)
    const row = page.locator('tbody tr').first()
    await expect(row).toBeVisible({ timeout: 30_000 })
    return (await row.locator('td.cell-_status').innerText()).trim()
  }

  try {
    expect(await status()).toBe('Utkast')
    // No separate approval column by default.
    await expect(page.locator('thead').getByText('Godkjenning', { exact: true })).toHaveCount(0)

    expect((await page.request.patch(`/api/pages/${id}?locale=${DEFAULT_LOCALE}`, { data: { _status: 'published' } })).ok()).toBeTruthy()
    expect(await status()).toBe('Publisert')

    expect((await page.request.patch(`/api/pages/${id}?locale=${DEFAULT_LOCALE}&draft=true`, { data: { title: `Statustest ${slug} endret` } })).ok()).toBeTruthy()
    expect(await status()).toBe('Publisert med endringer')

    expect((await page.request.post(`/api/pages/${id}/workflow`, { data: { action: 'submit' } })).ok()).toBeTruthy()
    expect(await status()).toBe('Publisert med endringer · til godkjenning')
  } finally {
    await page.request.delete(`/api/pages/${id}`)
  }
})

test('the media library shows the pictures as a grid, and the table on request', async ({ page }) => {
  await signIn(page)
  await page.goto('/admin/collections/media')
  const grid = page.getByRole('button', { name: 'Rutenett' })
  const list = page.getByRole('button', { name: 'Liste' })
  await expect(grid).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 })
  expect((await grid.boundingBox())!.height).toBeGreaterThanOrEqual(44)

  // Cards in a grid, each with a picture wider than the list's small thumbnail.
  const body = page.locator('.collection-list tbody')
  await expect(body).toHaveCSS('display', 'grid')
  await expect(page.locator('thead')).toBeHidden()
  const picture = page.locator('td.cell-filename img').first()
  await expect(picture).toBeVisible()
  expect((await picture.boundingBox())!.width).toBeGreaterThan(100)

  // The table, kept after a reload; then back to the grid.
  await list.click()
  await expect(page.locator('thead')).toBeVisible()
  await page.reload()
  await expect(list).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 })
  await expect(page.locator('thead')).toBeVisible()
  await grid.click()
  await expect(body).toHaveCSS('display', 'grid')
})
