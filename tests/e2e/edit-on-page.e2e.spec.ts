import { expect, test } from '@playwright/test'

import { DEFAULT_LOCALE, DEFAULT_SITE, localePath } from '../../src/lib/sites'

const hero = (heading: string) => ({ blockType: 'hero', variant: 'text', heading, text: 'En ingress.' })

// Editing while browsing: a signed-in editor sees a pencil on each section of the live page, which
// opens the visual editor with that section selected. A visitor gets no pencils and no request.
test('signed-in editors get a pencil per section on the live page; visitors get nothing', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'checked on desktop')
  // The dev server compiles the admin, the page and the editor on first visit.
  test.setTimeout(240_000)
  const email = process.env.DEV_ADMIN_EMAIL!
  const password = process.env.DEV_ADMIN_PASSWORD!
  test.skip(!email || !password, 'run pnpm tsx scripts/dev-admin.ts first')
  await page.goto('/admin/login')
  await page.getByLabel(/e-post|email/i).fill(email)
  await page.getByLabel(/passord|password/i).fill(password)
  await page.getByRole('button', { name: /logg inn|login/i }).click()
  await page.getByRole('link', { name: /sider|pages/i }).first().waitFor({ timeout: 90_000 })

  const slug = `blyant-${Date.now()}`
  const res = await page.request.post(`/api/pages?locale=${DEFAULT_LOCALE}`, {
    data: { title: `Blyant ${slug}`, slug, site: DEFAULT_SITE, _status: 'published', layout: [hero('Første seksjon'), hero('Andre seksjon')] },
  })
  expect(res.ok()).toBeTruthy()
  const id = ((await res.json()) as { doc: { id: number } }).doc.id
  const url = new URL(localePath(DEFAULT_LOCALE, slug), page.url()).toString()

  try {
    // A visitor (no admin cookie): no pencils, and no question to the server about who is signed in.
    const visitor = await page.context().browser()!.newPage()
    const asked: string[] = []
    visitor.on('request', (r) => {
      if (r.url().includes('/api/users/me')) asked.push(r.url())
    })
    await visitor.goto(url)
    await expect(visitor.getByRole('heading', { name: 'Andre seksjon' })).toBeVisible({ timeout: 120_000 })
    await visitor.waitForTimeout(1500)
    await expect(visitor.locator('.kit-edit')).toHaveCount(0)
    expect(asked).toEqual([])
    await visitor.close()

    // The editor: a pencil per section (a 44 px target), and one opens the editor at that section.
    await page.goto(url)
    await expect(page.getByRole('link', { name: /^(Rediger seksjon|Edit section) 1$/ })).toBeVisible({ timeout: 60_000 })
    const pencil = page.getByRole('link', { name: /^(Rediger seksjon|Edit section) 2$/ })
    expect((await pencil.boundingBox())!.width).toBeGreaterThanOrEqual(44)
    await expect(page.getByRole('region', { name: /^(Redigering|Editing)$/ }).getByRole('link', { name: /^(Rediger siden|Edit page)$/ })).toHaveAttribute('href', `/admin/visual/pages/${id}?locale=${DEFAULT_LOCALE}`)

    // Hiding the pencils keeps the bar, to bring them back.
    await page.getByRole('button', { name: /^(Skjul redigeringsknappene|Hide edit buttons)$/ }).click()
    await expect(pencil).toHaveCount(0)
    await page.getByRole('button', { name: /^(Vis redigeringsknappene|Show edit buttons)$/ }).click()

    await pencil.click()
    await page.waitForURL(new RegExp(`/admin/visual/pages/${id}\\?locale=${DEFAULT_LOCALE}&section=1$`))
    const outline = page.getByRole('region', { name: /^(Seksjoner på siden|Sections on the page)$/ }).getByRole('listitem')
    await expect(outline.nth(1).locator('[aria-current="true"]')).toBeVisible({ timeout: 120_000 })
    await expect(outline.nth(0).locator('[aria-current="true"]')).toHaveCount(0)
  } finally {
    await page.request.delete(`/api/pages/${id}`)
  }
})
