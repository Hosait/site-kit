import Link from 'next/link'
import type { CSSProperties } from 'react'

import { ConsentSettingsButton } from '@/components/analytics/ConsentBanner'
import { CMSLink } from '@/components/CMSLink'
import { Logo } from '@/components/Logo'
import { RichText } from '@/components/RichText'
import { t } from '@/lib/i18n'
import { SITE_CONFIG, type Locale, type SiteKey } from '@/lib/sites'
import type { FooterTone } from '@/lib/theme-tokens'
import type { SiteSetting } from '@/payload-types'

/** Classes for each footer tone: background and text, link colours (muted, faint) and the rule. */
const TONES: Record<FooterTone, { footer: string; text: string; muted: string; faint: string; rule: string }> = {
  dark: { footer: 'on-dark bg-ink text-white', text: 'text-white', muted: '!text-white/75 hover:!text-white', faint: '!text-white/60 hover:!text-white', rule: 'border-white/10' },
  light: { footer: 'bg-tint text-ink', text: 'text-ink', muted: '!text-ink hover:!text-brand-text', faint: '!text-ink hover:!text-brand-text', rule: 'border-ink/15' },
}

/** Bunntekst: logo og tekst, kolonner fra CMS-et og juridisk tekst. Mørk eller lys etter site/theme.json `footer.tone`. */
export function Footer({ site, locale, settings, tone = 'dark' }: { site: SiteKey; locale: Locale; settings: SiteSetting | null; tone?: FooterTone }) {
  const s = t(locale)
  const c = TONES[tone]
  const light = tone === 'light'
  // Dark footers keep the kit's quiet links; light ones underline them, as body text does.
  const link = light ? c.muted : `${c.muted} no-underline`
  const cols = settings?.footerColumns?.length ?? 0
  const year = new Date().getFullYear()
  const copyright = settings?.copyright || `${settings?.legalName || SITE_CONFIG.brand.legalName} – © ${year}`

  return (
    <footer className={c.footer}>
      <div
        className="wrap-wide grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[var(--footer-cols)] lg:py-20"
        // With a text under the logo the first column gets more room and the columns share the rest.
        style={{ '--footer-cols': settings?.footerText ? `2fr repeat(${Math.max(cols, 1)}, minmax(0, 1fr))` : '1.2fr repeat(4, 1fr)' } as CSSProperties}
      >
        <div>
          <Link href={`/${locale}`} className={`site-footer-logo ${c.text}`} aria-label={s.home}>
            <Logo tone={light ? undefined : 'white'} />
          </Link>
          {settings?.footerText && (
            <div className="t-small mt-6 max-w-xl [&_h2]:mt-6 [&_h2]:font-bold [&_h3]:mt-6 [&_h3]:font-bold [&_p+p]:mt-3">
              <RichText data={settings.footerText} site={site} locale={locale} prose={false} />
            </div>
          )}
          {settings?.address?.street && (
            <address className={`mt-6 text-sm not-italic ${light ? '' : 'text-white/75'}`}>
              {settings.address.street}
              <br />
              {settings.address.postalCode} {settings.address.city}
            </address>
          )}
          {(settings?.phone || settings?.email) && (
            <p className={`mt-3 text-sm ${light ? '' : 'text-white/75'}`}>
              {settings?.phone && (
                <a href={`tel:${settings.phone.replace(/\s/g, '')}`} className={link}>
                  {settings.phone}
                </a>
              )}
              {settings?.phone && settings?.email && <br />}
              {settings?.email && (
                <a href={`mailto:${settings.email}`} className={link}>
                  {settings.email}
                </a>
              )}
            </p>
          )}
        </div>

        {(settings?.footerColumns ?? []).map((col, i) => (
          <nav key={col.id ?? i} aria-label={col.heading}>
            <h2 className="mb-3 text-sm font-bold">{col.heading}</h2>
            <ul className="space-y-1.5 text-sm">
              {(col.links ?? []).map((l, j) => (
                <li key={l.id ?? j}>
                  <CMSLink link={l.link} site={site} locale={locale} className={link} />
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className={`border-t ${c.rule}`}>
        <div className={`wrap-wide flex flex-col gap-4 py-6 text-xs md:flex-row md:items-start md:justify-between ${light ? '' : 'text-white/60'}`}>
          <div className="max-w-3xl space-y-2">
            <p>{copyright}</p>
            {settings?.legal && <p>{settings.legal}</p>}
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {(settings?.legalLinks ?? []).map((l, i) => (
              <li key={l.id ?? i}>
                <CMSLink link={l.link} site={site} locale={locale} className={c.faint} />
              </li>
            ))}
            <li>
              <ConsentSettingsButton label={s.cookieSettings} className={`${c.faint} underline`} />
            </li>
            {(settings?.social ?? []).map((so, i) => (
              <li key={`so-${i}`}>
                <a href={so.url} className={`${c.faint} capitalize`} rel="noopener noreferrer">
                  {so.network}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  )
}
