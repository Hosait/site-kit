import { expect, test, type Browser, type Page } from '@playwright/test'

import { DEFAULT_LOCALE, DEFAULT_SITE } from '../../src/lib/sites'

/**
 * The admin by role: what reviewers may not change, the lists' status column, «Ny side» asking for the
 * title first, approving a page in the visual editor, the menu's approval and the read-only appearance,
 * and the polish: column pickers, sort buttons and the account page.
 */
async function signIn(page: Page, email = process.env.DEV_ADMIN_EMAIL!, password = process.env.DEV_ADMIN_PASSWORD!) {
  test.skip(!email || !password, 'run pnpm tsx scripts/dev-admin.ts first')
  await page.goto('/admin/login')
  await page.getByLabel(/e-post|email/i).fill(email)
  await page.getByLabel(/passord|password/i).fill(password)
  await page.getByRole('button', { name: /logg inn|login/i }).click()
  await page.getByRole('link', { name: /sider|pages/i }).first().waitFor({ timeout: 90_000 })
}

/** A user with `role` for one test, signed in in a browser of their own; `done` deletes them. */
async function member(admin: Page, browser: Browser, role: 'reviewer' | 'editor' = 'reviewer') {
  const stamp = Date.now()
  const email = `${role}-${stamp}@site.localhost`
  const password = `Rolle-${stamp}-${role}`
  const res = await admin.request.post('/api/users', { data: { email, password, name: role, role } })
  expect(res.ok(), await res.text()).toBeTruthy()
  const id = ((await res.json()) as { doc: { id: number } }).doc.id
  const page = await (await browser.newContext()).newPage()
  await signIn(page, email, password)
  return { page, done: async () => (await page.context().close(), await admin.request.delete(`/api/users/${id}`)) }
}

test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop', 'one device is enough')
  await context.addCookies([{ name: 'payload-lng', value: 'nb', url: baseURL! }])
})

test('reviewers read pictures, documents and forms but cannot change them; nor redirects', async ({ page, browser }) => {
  await signIn(page)
  const r = await member(page, browser)
  try {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64')
    const upload = await r.page.request.post('/api/media', { multipart: { file: { name: 'x.png', mimeType: 'image/png', buffer: png }, _payload: JSON.stringify({ alt: 'x' }) } })
    expect(upload.status()).toBe(403)
    // An id that does not exist: 403 means refused before looking, 404 would mean allowed.
    expect((await r.page.request.delete('/api/media/99999999')).status()).toBe(403)
    expect((await r.page.request.delete('/api/documents/99999999')).status()).toBe(403)
    expect((await r.page.request.post('/api/forms', { data: { title: 'Ikke tillatt' } })).status()).toBe(403)
    expect((await r.page.request.delete('/api/form-submissions/99999999')).status()).toBe(403)
    expect((await r.page.request.post('/api/redirects', { data: { from: '/ikke-tillatt', to: { type: 'custom', url: '/' } } })).status()).toBe(403)
    // Reading still works, and the media list offers no upload.
    expect((await r.page.request.get('/api/media?limit=1')).ok()).toBeTruthy()
    await r.page.goto('/admin/collections/media')
    await expect(r.page.getByRole('heading', { name: 'Bilder og video' })).toBeVisible({ timeout: 30_000 })
    await expect(r.page.getByRole('link', { name: /Opprett ny/ })).toHaveCount(0)
  } finally {
    await r.done()
  }
})

test('the page list names its status column «Status», and the column picker has no panel fields', async ({ page }) => {
  await signIn(page)
  await page.goto('/admin/collections/pages')
  const head = page.locator('thead')
  await expect(head).toContainText('Status', { timeout: 30_000 })
  await expect(head).not.toContainText('_status')
  await page.getByRole('button', { name: 'Kolonner' }).click()
  await expect(page.getByRole('button', { name: 'Status', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^(_status|Placement|Plassering|Editorial)$/ })).toHaveCount(0)
})

test('«Ny side» asks for the title first and creates nothing before that; then the page opens in the visual editor', async ({ page, browser }) => {
  await signIn(page)
  const count = async () => ((await (await page.request.get('/api/pages?limit=1&depth=0&draft=true')).json()) as { totalDocs: number }).totalDocs
  const before = await count()
  // Payload's «Opprett ny» in the list leads here, with no page made.
  await page.goto('/admin/collections/pages/create')
  await expect(page).toHaveURL(/\/admin\/new-page$/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'Ny side' })).toBeVisible()
  expect(await count()).toBe(before)
  await expect(page.getByRole('button', { name: 'Lag siden' })).toBeDisabled()

  const title = `Ny side ${Date.now()}`
  await page.getByLabel('Tittel').fill(title)
  await page.getByRole('button', { name: 'Lag siden' }).click()
  await expect(page).toHaveURL(/\/admin\/visual\/pages\/\d+$/, { timeout: 30_000 })
  const id = Number(page.url().split('/').pop())
  try {
    await expect(page.getByRole('heading', { name: new RegExp(title) })).toBeVisible({ timeout: 60_000 })
    const doc = (await (await page.request.get(`/api/pages/${id}?draft=true&depth=0&locale=${DEFAULT_LOCALE}`)).json()) as { title: string; _status: string; site: string }
    expect(doc).toMatchObject({ title, _status: 'draft', site: DEFAULT_SITE })
  } finally {
    await page.request.delete(`/api/pages/${id}`)
  }

  // A reviewer who opens the address is told what their role can do instead of «not signed in».
  const r = await member(page, browser)
  try {
    await r.page.goto('/admin/collections/pages/create')
    await expect(r.page.getByText('Rollen din kan ikke lage sider.', { exact: false })).toBeVisible({ timeout: 30_000 })
    await expect(r.page.getByLabel('Tittel')).toHaveCount(0)
  } finally {
    await r.done()
  }
  expect(await count()).toBe(before)
})

test('a reviewer approves or asks for changes in the visual editor, without the editing tools', async ({ page, browser }) => {
  test.setTimeout(180_000)
  await signIn(page)
  const made = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}&draft=true`, {
    data: { title: `Til godkjenning ${Date.now()}`, slug: `til-godkjenning-${Date.now()}`, site: DEFAULT_SITE, _status: 'draft', layout: [{ blockType: 'hero', variant: 'text', heading: 'Første overskrift', text: 'En ingress.' }] },
  })
  const id = ((await made.json()) as { doc: { id: number } }).doc.id
  const submit = () => page.request.post(`/api/pages/${id}/workflow`, { data: { action: 'submit' } })
  const state = async () => ((await (await page.request.get(`/api/pages/${id}?draft=true&depth=0`)).json()) as { workflow: string }).workflow
  expect((await submit()).ok()).toBeTruthy()
  const r = await member(page, browser)
  try {
    const open = async () => {
      await r.page.goto(`/admin/visual/pages/${id}`)
      await expect(r.page.frameLocator('iframe[title="Forhåndsvisning av siden"]').getByRole('heading', { name: 'Første overskrift' })).toBeVisible({ timeout: 120_000 })
    }
    await open()
    const header = r.page.locator('header').first()
    await expect(header.getByRole('button', { name: 'Angre' })).toHaveCount(0)
    await expect(header.getByRole('button', { name: 'Enkel' })).toHaveCount(0)
    await expect(r.page.getByLabel('Sidetittel')).toHaveAttribute('readonly', '')
    await expect(r.page.getByText('Klikk på en seksjon for å velge den', { exact: false })).toHaveCount(0)

    const panel = r.page.getByRole('region', { name: 'Godkjenning' })
    await expect(panel.getByText('Til godkjenning')).toBeVisible()
    await panel.getByLabel('Melding (valgfritt)').fill('Kortere ingress, takk.')
    await panel.getByRole('button', { name: 'Be om endringer' }).click()
    await expect(panel.getByText('Endringer ønskes')).toBeVisible({ timeout: 30_000 })
    expect(await state()).toBe('changes-requested')
    await expect(panel.getByRole('button', { name: 'Godkjenn' })).toHaveCount(0)

    expect((await submit()).ok()).toBeTruthy()
    await open()
    await panel.getByRole('button', { name: 'Godkjenn' }).click()
    await expect(panel.getByText('Godkjent')).toBeVisible({ timeout: 30_000 })
    expect(await state()).toBe('approved')
  } finally {
    await r.done()
    await page.request.delete(`/api/pages/${id}`)
  }
})

test('editors send the menu for approval instead of publishing it, a reviewer approves it, and appearance says why it is read-only', async ({ page, browser }) => {
  test.setTimeout(240_000)
  await signIn(page)
  const find = async () => ((await (await page.request.get(`/api/site-settings?where[site][equals]=${DEFAULT_SITE}&limit=1&depth=0&draft=true`)).json()) as { docs: { id: number; title: string; workflow: string }[] }).docs[0]
  const settings = await find()
  test.skip(!settings, 'no site settings in this database')
  const somePage = ((await (await page.request.get(`/api/pages?where[site][equals]=${DEFAULT_SITE}&limit=1&depth=0&draft=true`)).json()) as { docs: { id: number }[] }).docs[0]
  const e = await member(page, browser, 'editor')
  const r = await member(page, browser)
  try {
    // Publishing is the publishers'; a draft is not refused, and it sends a waiting or approved menu back to draft.
    expect((await e.page.request.patch(`/api/site-settings/${settings.id}`, { data: { _status: 'published' } })).status()).toBe(403)
    expect((await e.page.request.patch(`/api/site-settings/${settings.id}?draft=true`, { data: {} })).ok()).toBeTruthy()
    expect((await find()).workflow).not.toMatch(/in-review|approved/)

    // The visual editor's «Meny» offers approval, not publishing.
    if (somePage) {
      await e.page.goto(`/admin/visual/pages/${somePage.id}`)
      await e.page.getByRole('tab', { name: 'Meny' }).click({ timeout: 120_000 })
      await expect(e.page.getByRole('button', { name: 'Send til godkjenning' })).toBeVisible({ timeout: 30_000 })
      await expect(e.page.getByRole('button', { name: 'Publiser menyen' })).toHaveCount(0)
    }

    // The settings form: «Send til godkjenning» in the panel.
    await e.page.goto(`/admin/collections/site-settings/${settings.id}`)
    await e.page.getByRole('button', { name: 'Send til godkjenning' }).click({ timeout: 60_000 })
    await expect.poll(async () => (await find()).workflow, { timeout: 30_000 }).toBe('in-review')

    // The reviewer finds it on the dashboard, opens it (the settings are no longer hidden from them) and approves.
    await r.page.goto('/admin')
    const waiting = r.page.locator('section', { has: r.page.getByRole('heading', { name: 'Venter på godkjenning' }) })
    await expect(waiting.getByRole('link', { name: settings.title })).toBeVisible({ timeout: 30_000 })
    await r.page.goto(`/admin/collections/site-settings/${settings.id}`)
    await r.page.getByRole('button', { name: 'Godkjenn' }).click({ timeout: 60_000 })
    await expect.poll(async () => (await find()).workflow, { timeout: 30_000 }).toBe('approved')

    // Appearance: the editor is told why the form is read-only; an admin what saving does.
    await e.page.goto('/admin/globals/appearance')
    await expect(e.page.getByRole('note')).toContainText('Rollen din kan se utseendet, men ikke endre det', { timeout: 60_000 })
    await page.goto('/admin/globals/appearance')
    await expect(page.getByRole('note')).toContainText('Lagre gir et utkast', { timeout: 60_000 })
  } finally {
    await e.done()
    await r.done()
  }
})

test('the column pickers offer no technical fields, sort buttons have names, and the account page has no Payload words', async ({ page, browser }) => {
  test.setTimeout(180_000)
  await signIn(page)
  const picker = async (path: string, known: string, technical: RegExp) => {
    await page.goto(path)
    await page.getByRole('button', { name: 'Kolonner' }).click({ timeout: 30_000 })
    await expect(page.getByRole('button', { name: known, exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: technical })).toHaveCount(0)
  }
  await picker('/admin/collections/media?view=table', 'Filnavn', /^(Prefix|_object Key|URL|Thumbnail URL)$|^Sizes >/)
  await picker('/admin/collections/documents', 'Tittel', /^(Prefix|_object Key|URL|Thumbnail URL)$/)
  await picker('/admin/collections/pages', 'Tittel', /^SEO > (Overview|Preview)$/)
  await picker('/admin/collections/form-submissions', 'Nettsted', /^Submission Data$/)
  // Payload put the { nb, en } label straight into the sort buttons' names.
  await page.goto('/admin/collections/pages')
  await expect(page.getByRole('button', { name: 'Sorter: Stigende' }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('button[aria-label*="object Object"]')).toHaveCount(0)

  // The account page: no «Tving opplåsing» on one's own account, and no «Payload» in the settings' heading.
  await page.goto('/admin/account')
  await expect(page.getByRole('heading', { name: 'Innstillinger for administrasjonen' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Tving opplåsing' })).toHaveCount(0)
  const r = await member(page, browser)
  try {
    // An admin still unlocks others; a reviewer may not unlock anyone.
    const id = ((await (await r.page.request.get('/api/users/me')).json()) as { user: { id: number; email: string } }).user
    await page.goto(`/admin/collections/users/${id.id}`)
    await expect(page.getByRole('button', { name: 'Tving opplåsing' })).toBeVisible({ timeout: 30_000 })
    expect((await r.page.request.post('/api/users/unlock', { data: { email: id.email } })).status()).toBe(403)
  } finally {
    await r.done()
  }
})
