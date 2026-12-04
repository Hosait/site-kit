import { expect, test, type Page } from '@playwright/test'

import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

/**
 * The admin's lists (one status column, the media library as a grid), placing pages in the page tree
 * instead of the form, the content check for links that do not work, and «Enkel» for the whole admin.
 */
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

test('those who may publish place pages in the tree: the form says where a page is, the tree makes a page the home page', async ({ page }) => {
  await signIn(page)
  const slug = `ny-forside-${Date.now()}`
  const title = `Ny forside ${slug}`
  const created = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}`, { data: { title, slug, site: DEFAULT_SITE, _status: 'published' } })
  expect(created.ok()).toBeTruthy()
  const id = ((await created.json()) as { doc: { id: number } }).doc.id
  const homeOf = async () =>
    ((await (await page.request.get(`/api/pages?where[isHome][equals]=true&where[site][equals]=${DEFAULT_SITE}&depth=0&limit=1&draft=true`)).json()) as { docs: { id: number }[] }).docs[0]?.id
  const home = await homeOf()

  try {
    // The form: where the page is and a link to the tree, not the parent, order and home fields.
    await page.goto(`/admin/collections/pages/${id}?form=1`)
    await expect(page.getByText('Øverst, rett under forsiden')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('link', { name: 'Flytt i sidetreet' })).toBeVisible()
    await expect(page.getByText('Overordnet side', { exact: true })).toHaveCount(0)
    await expect(page.getByText('Rekkefølge blant søsken', { exact: true })).toHaveCount(0)

    // The tree asks first, then swaps; with unpublished changes on either page it says what to do instead.
    await page.goto('/admin/page-tree')
    await page.getByRole('button', { name: `Gjør «${title}» til forside` }).click()
    await expect(page.getByText(/blir forsiden, og .* blir en vanlig side øverst/)).toBeVisible()
    await page.getByRole('button', { name: 'Gjør til forside', exact: true }).click()
    const done = page.getByText(`«${title}» er forsiden.`)
    const refused = page.getByText('Publiser siden og forsiden først: forsiden byttes på nettstedet med en gang.')
    await expect(done.or(refused)).toBeVisible({ timeout: 30_000 })
    if (await done.isVisible()) {
      expect(await homeOf()).toBe(id)
      await expect(page.locator('li', { hasText: title }).getByText('Forside', { exact: true }).first()).toBeVisible()
    } else {
      expect(await homeOf()).toBe(home)
    }
  } finally {
    // Back as it was: the old home page first, then the test page goes.
    if (home && (await homeOf()) === id) await page.request.post(`/api/pages/tree-home?locale=${DEFAULT_LOCALE}`, { data: { id: home } })
    await page.request.delete(`/api/pages/${id}`)
  }
  expect(await homeOf()).toBe(home)
})

test('the content check finds a page that links to a page visitors cannot open', async ({ page }) => {
  await signIn(page)
  const stamp = Date.now()
  const target = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, {
    data: { title: `Lenkemål ${stamp}`, slug: `lenkemal-${stamp}`, site: DEFAULT_SITE, _status: 'draft' },
  })
  const targetId = ((await target.json()) as { doc: { id: number } }).doc.id
  const linking = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}`, {
    data: {
      title: `Lenker ${stamp}`,
      slug: `lenker-${stamp}`,
      site: DEFAULT_SITE,
      _status: 'published',
      layout: [{ blockType: 'cards', items: [{ title: 'Kort', link: { type: 'reference', reference: { relationTo: 'pages', value: targetId }, label: 'Les' } }] }],
    },
  })
  expect(linking.ok()).toBeTruthy()
  const linkingId = ((await linking.json()) as { doc: { id: number } }).doc.id

  try {
    await page.goto('/admin')
    const check = page.getByRole('link', { name: 'Sider med lenker som ikke virker' })
    await expect(check).toBeVisible({ timeout: 30_000 })
    await check.click()
    await expect(page.locator('tbody tr', { hasText: `Lenker ${stamp}` })).toBeVisible({ timeout: 30_000 })
  } finally {
    await page.request.delete(`/api/pages/${linkingId}`)
    await page.request.delete(`/api/pages/${targetId}`)
  }
})

test('«Enkel» in the top bar gives the whole admin fewer choices, and keeps what the hidden fields hold', async ({ page }) => {
  test.setTimeout(180_000)
  await signIn(page)
  const me = ((await (await page.request.get('/api/users/me')).json()) as { user: { id: number; simpleMode?: boolean | null } }).user
  const setMode = (simpleMode: boolean) => page.request.patch(`/api/users/${me.id}`, { data: { simpleMode } })
  expect((await setMode(false)).ok()).toBeTruthy()
  const stamp = Date.now()
  const created = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}`, {
    data: {
      title: `Enkel ${stamp}`,
      slug: `enkel-${stamp}`,
      site: DEFAULT_SITE,
      _status: 'published',
      contents: true,
      layout: [{ blockType: 'cards', items: [{ title: 'Kort' }], section: { spaceTop: 'l' } }],
    },
  })
  expect(created.ok()).toBeTruthy()
  const id = ((await created.json()) as { doc: { id: number } }).doc.id
  const auditLog = page.locator('#nav-content-audit-log')
  const mode = page.getByRole('switch', { name: 'Enkel' })

  try {
    // From a system entry «Enkel» hides, the switch goes to the dashboard.
    await page.goto('/admin/collections/content-audit-log')
    await expect(mode).toHaveAttribute('aria-checked', 'false', { timeout: 30_000 })
    expect((await mode.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await expect(auditLog).toHaveCount(1)
    await mode.click()
    await page.waitForURL(/\/admin\/?$/, { timeout: 30_000 })
    await expect(mode).toHaveAttribute('aria-checked', 'true', { timeout: 30_000 })
    await expect(auditLog).toHaveCount(0)
    await expect(page.locator('#nav-pages')).toBeVisible()
    // Nor does the dashboard link to what «Enkel» hides: it would lead straight back here.
    await expect(page.getByText('Siste endringer', { exact: true }).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('link', { name: 'Hele endringsloggen' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Åpne flyttelisten' })).toHaveCount(0)

    // The form without «Avansert» and «Seksjonsoppsett»; saving keeps what they hold.
    await page.goto(`/admin/collections/pages/${id}?form=1`)
    await expect(page.getByText('Plassering', { exact: true })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('Avansert', { exact: true })).toHaveCount(0)
    await expect(page.getByText('Seksjonsoppsett', { exact: true })).toHaveCount(0)
    await page.locator('#field-title').fill(`Enkel ${stamp} endret`)
    // Pages save drafts by themselves (autosave).
    await expect
      .poll(async () => ((await (await page.request.get(`/api/pages/${id}?draft=true&depth=0&locale=${DEFAULT_LOCALE}`)).json()) as { title: string }).title, { timeout: 30_000 })
      .toBe(`Enkel ${stamp} endret`)
    const saved = (await (await page.request.get(`/api/pages/${id}?draft=true&depth=0&locale=${DEFAULT_LOCALE}`)).json()) as {
      contents?: boolean
      layout: { section?: { spaceTop?: string } }[]
    }
    expect(saved.contents).toBe(true)
    expect(saved.layout[0].section?.spaceTop).toBe('l')

    // And back: everything again.
    await mode.click()
    await expect(mode).toHaveAttribute('aria-checked', 'false', { timeout: 30_000 })
    await expect(page.getByText('Avansert', { exact: true })).toBeVisible()
    await expect(auditLog).toHaveCount(1)
    await page.goto('/admin')
    await expect(page.getByRole('link', { name: 'Hele endringsloggen' })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('link', { name: 'Åpne flyttelisten' })).toBeVisible()
  } finally {
    await setMode(Boolean(me.simpleMode))
    await page.request.delete(`/api/pages/${id}`)
  }
})
