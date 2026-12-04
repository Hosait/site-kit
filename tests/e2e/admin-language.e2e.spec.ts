import { readFileSync } from 'node:fs'

import { expect, test, type Page } from '@playwright/test'

import { SITE_CONFIG, SITE_OPTIONS } from '../../src/lib/sites'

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

    // «Erstatt alt» asks for a typed word before it can run (only opened and cancelled here).
    await page.getByRole('button', { name: t('Erstatt alt'), exact: true }).click()
    const replace = page.getByRole('button', { name: t('Erstatt alt innhold') })
    await expect(replace).toBeDisabled()
    await page.getByLabel(t('Skriv {word} for å bekrefte').replace('{word}', t('ERSTATT'))).fill(t('ERSTATT'))
    await expect(replace).toBeEnabled()
    await page.getByRole('button', { name: t('Avbryt'), exact: true }).click()
    await expect(replace).toBeHidden()

    // The page form: «Ny side» asks for the title, then the page opens in the visual editor (its name in
    // the browser tab); «Alle felt» there opens the form, with a field label, the sidebar in groups and
    // the block picker's groups.
    await page.goto('/admin/collections/pages/create')
    const title = `${t('Ny side')} ${Date.now()}`
    await page.getByLabel(t('Tittel')).fill(title)
    await page.getByRole('button', { name: t('Lag siden') }).click()
    await page.waitForURL(/\/admin\/visual\/pages\/\d+$/, { timeout: 60_000 })
    const created = page.url().split('/').pop()
    await expect(page).toHaveTitle(`${title} – ${t('Visuell redigering')}${SITE_CONFIG.admin.titleSuffix}`)
    await page.getByRole('link', { name: t('Alle felt') }).click()
    await page.waitForURL(/\?form=1$/)
    await expect(page.getByRole('textbox', { name: new RegExp(`^${t('Tittel')}`) })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText(t('Adresse og plassering'), { exact: true })).toBeVisible()
    await expect(page.getByText(t('Avansert'), { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('textbox', { name: t('Tekst i båndet') })).toBeHidden()
    await page.getByRole('button', { name: new RegExp(`${t('Seksjon')}$`, 'i') }).first().click()
    await expect(page.getByText(t('Topp og tekst'), { exact: true }).first()).toBeVisible()
    await page.request.delete(`/api/pages/${created}`)

    // The settings open by the site's name, not its key (`main`).
    await page.goto('/admin/collections/site-settings')
    await page.waitForURL(/\/collections\/site-settings\/\d+$/, { timeout: 30_000 })
    await expect(page.getByRole('heading', { level: 1, name: SITE_OPTIONS[0].label })).toBeVisible()

    // A server-rendered view: the analytics page's heading, tabs and the filter's options.
    await page.goto('/admin/analytics')
    await expect(page.getByRole('heading', { level: 1, name: t('Besøksanalyse') })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('link', { name: t('Sider og brukeratferd') }).first()).toBeVisible()
    await expect(page.getByRole('combobox', { name: t('Periode') })).toContainText(t('Siste 30 dager'))
  })
}

// The admin language in one click from the top bar, and Payload's content-language menu named
// apart from it («Innholdsspråk»; Payload's own word is «Språk», like the admin language).
test('the top bar switches the admin language both ways; the content language has its own name', async ({ page, context, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop', 'one device is enough')
  await context.addCookies([{ name: 'payload-lng', value: 'nb', url: baseURL! }])
  await signIn(page)
  await page.goto('/admin')
  const toEnglish = page.getByRole('button', { name: 'Bytt språket i administrasjonen til English' })
  const toNorwegian = page.getByRole('button', { name: 'Switch the admin language to Norsk' })
  const contentLanguage = page.locator('.app-header__localizer')

  await expect(contentLanguage).toContainText('Innholdsspråk:')
  expect((await toEnglish.boundingBox())!.height).toBeGreaterThanOrEqual(44)

  await toEnglish.click()
  await expect(toNorwegian).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('link', { name: 'Pages', exact: true }).first()).toBeVisible()
  await expect(contentLanguage).toContainText('Content language:')

  await toNorwegian.click()
  await expect(toEnglish).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('link', { name: 'Sider', exact: true }).first()).toBeVisible()
})
