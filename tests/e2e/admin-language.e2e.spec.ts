import { readFileSync } from 'node:fs'

import { expect, test, type Page } from '@playwright/test'

// Read as a file: Playwright loads specs as ES modules, which import JSON only with an attribute.
const EN: Record<string, string> = JSON.parse(readFileSync('src/lib/admin-i18n/en.json', 'utf8'))
const english = (nb: string): string | undefined => EN[nb]

/**
 * The admin in both languages (src/lib/admin-i18n): with the user's choice in Payload's
 * `payload-lng` cookie (the account page sets it), the kit's labels, the block picker and the kit's
 * own panels follow it.
 */
async function signIn(page: Page, email = process.env.DEV_ADMIN_EMAIL!, password = process.env.DEV_ADMIN_PASSWORD!) {
  test.skip(!email || !password, 'run pnpm tsx scripts/dev-admin.ts first')
  await page.goto('/admin/login')
  await page.getByLabel(/e-post|email/i).fill(email)
  await page.getByLabel(/passord|password/i).fill(password)
  await page.getByRole('button', { name: /logg inn|login/i }).click()
  await page.getByRole('link', { name: /sider|pages/i }).first().waitFor({ timeout: 90_000 })
}

for (const language of ['nb', 'en'] as const) {
  test(`the admin is in ${language === 'nb' ? 'Norwegian' : 'English'} when the user picks it`, async ({ page, context, baseURL }, info) => {
    test.skip(info.project.name !== 'desktop', 'one device is enough')
    const t = (nb: string) => (language === 'en' ? (english(nb) ?? nb) : nb)
    await context.addCookies([{ name: 'payload-lng', value: language, url: baseURL! }])
    await signIn(page)

    // The kit's own panel on the dashboard (admins, outside production) and the collection names.
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: t('Testinnhold') })).toBeVisible()
    await expect(page.getByRole('link', { name: t('Sider'), exact: true }).first()).toBeVisible()

    // The page form: a field label, and the block picker's groups.
    await page.goto('/admin/collections/pages/create')
    await expect(page.getByRole('textbox', { name: new RegExp(`^${t('Tittel')}`) })).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: new RegExp(`${t('Seksjon')}$`, 'i') }).first().click()
    await expect(page.getByText(t('Topp og tekst'), { exact: true }).first()).toBeVisible()

    // A server-rendered view: the analytics page's heading, tabs and the filter's options.
    await page.goto('/admin/analytics')
    await expect(page.getByRole('heading', { level: 1, name: t('Besøksanalyse') })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('link', { name: t('Sider og brukeratferd') })).toBeVisible()
    await expect(page.getByRole('combobox', { name: t('Periode') })).toContainText(t('Siste 30 dager'))
  })
}
