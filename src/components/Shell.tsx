import type { ReactNode } from 'react'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/header/Header'
import { LanguageBanner } from '@/components/LanguageBanner'
import { getSettings } from '@/lib/data'
import { t } from '@/lib/i18n'
import { getTheme } from '@/lib/site-theme'
import type { Locale, SiteKey } from '@/lib/sites'
import type { Page } from '@/payload-types'

/** Ramme rundt alle sider: hopp-lenke, språkbanner, meny, innhold, seksjonen over bunnteksten og bunntekst. */
export async function Shell({
  site,
  locale,
  alternateHref,
  analytics,
  draft = false,
  children,
}: {
  site: SiteKey
  locale: Locale
  alternateHref: string | null
  /** Hva siden er, for besøksanalysen (leses av src/components/analytics/Tracker.tsx). */
  analytics?: { kind: 'page' | 'article' | 'search' | 'other'; id?: number }
  /** Preview: the drafts of the settings (menu, footer) and the theme. */
  draft?: boolean
  children: ReactNode
}) {
  const [settings, theme] = await Promise.all([getSettings(site, locale, draft), getTheme(draft)])
  const footerSection = settings?.footerSection
  return (
    <>
      <a
        href="#innhold"
        className="sr-only z-50 rounded-full bg-brand px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t(locale).skipToContent}
      </a>
      <LanguageBanner locale={locale} alternateHref={alternateHref} />
      <Header site={site} locale={locale} settings={settings} alternateHref={alternateHref} />
      <main
        id="innhold"
        tabIndex={-1}
        className="outline-none"
        data-a-kind={analytics?.kind}
        data-a-id={analytics?.id}
      >
        {children}
      </main>
      {/* The same on every page, like the footer, so it sits outside the page's own content. */}
      {footerSection && (
        <RenderBlocks
          blocks={[{ blockType: 'globalSection', globalSection: footerSection }] as Page['layout']}
          site={site}
          locale={locale}
          draft={draft}
          looks={theme.blocks}
          first={false}
        />
      )}
      <Footer site={site} locale={locale} settings={settings} look={theme.footer} />
    </>
  )
}
