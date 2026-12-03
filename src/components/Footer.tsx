import Link from 'next/link'
import { Fragment, type CSSProperties, type ReactNode } from 'react'

import { ConsentSettingsButton } from '@/components/analytics/ConsentBanner'
import { CMSLink } from '@/components/CMSLink'
import { Logo } from '@/components/Logo'
import { RichText } from '@/components/RichText'
import { t } from '@/lib/i18n'
import { SITE_CONFIG, type Locale, type SiteKey } from '@/lib/sites'
import type { FooterTone, ThemeTokens } from '@/lib/theme-tokens'
import type { SiteSetting } from '@/payload-types'
import { cn } from '@/utilities/ui'

/** Classes for each footer tone: background and text, link colours (muted, faint) and the rule. */
const TONES: Record<FooterTone, { footer: string; text: string; muted: string; faint: string; rule: string }> = {
  dark: { footer: 'on-dark bg-ink text-white', text: 'text-white', muted: '!text-white/75 hover:!text-white', faint: '!text-white/60 hover:!text-white', rule: 'border-white/10' },
  light: { footer: 'bg-tint text-ink', text: 'text-ink', muted: '!text-ink hover:!text-brand-text', faint: '!text-ink hover:!text-brand-text', rule: 'border-ink/15' },
}

/**
 * Bunntekst: logo og tekst, kolonner fra CMS-et og juridisk tekst. `look` comes from site/theme.json
 * and «Utseende»: the tone, the logo beside or above the columns, the bottom as a ruled bar or one
 * line, and whether the address, phone and email show.
 */
export function Footer({ site, locale, settings, look }: { site: SiteKey; locale: Locale; settings: SiteSetting | null; look?: ThemeTokens['footer'] }) {
  const s = t(locale)
  const tone = look?.tone ?? 'dark'
  const c = TONES[tone]
  const light = tone === 'light'
  const above = look?.layout === 'above'
  const showContact = look?.contact !== 'hide'
  // Dark footers keep the kit's quiet links; light ones underline them, as body text does.
  const link = light ? c.muted : `${c.muted} no-underline`
  const columns = settings?.footerColumns ?? []
  const year = new Date().getFullYear()
  const copyright = settings?.copyright || `${settings?.legalName || SITE_CONFIG.brand.legalName} – © ${year}`
  const contact = showContact && (settings?.address?.street || settings?.phone || settings?.email)
  const firstColumn = !above || Boolean(settings?.footerText || contact)
  // With a text under the logo the first column gets more room; a column with a text gets more than one with links only.
  const tracks = columns.map((col) => (col.text ? 'minmax(0, 1.5fr)' : 'minmax(0, 1fr)'))
  const template =
    !settings?.footerText && !above
      ? '1.2fr repeat(4, 1fr)'
      : [...(settings?.footerText ? ['2fr'] : []), ...(tracks.length ? tracks : ['minmax(0, 1fr)'])].join(' ')

  const logo = (
    <Link href={`/${locale}`} className={`site-footer-logo ${c.text}`} aria-label={s.home}>
      <Logo tone={light ? undefined : 'white'} />
    </Link>
  )
  const bottomLinks: ReactNode[] = [
    ...(settings?.legalLinks ?? []).map((l, i) => <CMSLink key={l.id ?? i} link={l.link} site={site} locale={locale} className={c.faint} />),
    <ConsentSettingsButton key="consent" label={s.cookieSettings} className={`${c.faint} underline`} />,
    ...(settings?.social ?? []).map((so, i) => (
      <a key={`so-${i}`} href={so.url} className={`${c.faint} capitalize`} rel="noopener noreferrer">
        {so.network}
      </a>
    )),
  ]

  return (
    <footer className={c.footer}>
      {above && <div className="wrap-wide pt-14 lg:pt-20">{logo}</div>}
      <div
        className={cn('wrap-wide grid gap-10 pb-14 md:grid-cols-2 lg:grid-cols-[var(--footer-cols)] lg:pb-20', above ? 'pt-10' : 'pt-14 lg:pt-20')}
        style={{ '--footer-cols': template } as CSSProperties}
      >
        {firstColumn && (
          <div>
            {!above && logo}
            {settings?.footerText && (
              <div className={cn('t-small max-w-xl [&_h2]:mt-6 [&_h2]:font-bold [&_h3]:mt-6 [&_h3]:font-bold [&_p+p]:mt-3', !above && 'mt-6')}>
                <RichText data={settings.footerText} site={site} locale={locale} prose={false} />
              </div>
            )}
            {showContact && settings?.address?.street && (
              <address className={`mt-6 text-sm not-italic ${light ? '' : 'text-white/75'}`}>
                {settings.address.street}
                <br />
                {settings.address.postalCode} {settings.address.city}
              </address>
            )}
            {showContact && (settings?.phone || settings?.email) && (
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
        )}

        {columns.map((col, i) => {
          const links = col.links ?? []
          const Col = links.length ? 'nav' : 'div'
          return (
            <Col key={col.id ?? i} aria-label={links.length ? (col.heading ?? undefined) : undefined}>
              {col.heading && <h2 className="mb-3 text-sm font-bold">{col.heading}</h2>}
              {col.text && (
                <div className="t-small [&_p+p]:mt-3">
                  <RichText data={col.text} site={site} locale={locale} prose={false} />
                </div>
              )}
              {links.length > 0 && (
                <ul className={cn('space-y-1.5 text-sm', col.text && 'mt-3')}>
                  {links.map((l, j) => (
                    <li key={l.id ?? j}>
                      <CMSLink link={l.link} site={site} locale={locale} className={link} />
                    </li>
                  ))}
                </ul>
              )}
            </Col>
          )
        })}
      </div>

      {look?.bottom === 'line' ? (
        <div className={`wrap-wide pb-10 text-xs ${light ? '' : 'text-white/60'}`}>
          <p className="site-footer-line flex flex-wrap items-center gap-x-2">
            <span>{copyright}</span>
            {bottomLinks.map((item, i) => (
              <Fragment key={i}>
                {i > 0 && <span aria-hidden="true">|</span>}
                <span className="inline-flex min-h-11 items-center">{item}</span>
              </Fragment>
            ))}
          </p>
          {settings?.legal && <p className="mt-2 max-w-3xl">{settings.legal}</p>}
        </div>
      ) : (
        <div className={`border-t ${c.rule}`}>
          <div className={`wrap-wide flex flex-col gap-4 py-6 text-xs md:flex-row md:items-start md:justify-between ${light ? '' : 'text-white/60'}`}>
            <div className="max-w-3xl space-y-2">
              <p>{copyright}</p>
              {settings?.legal && <p>{settings.legal}</p>}
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {bottomLinks.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </footer>
  )
}
