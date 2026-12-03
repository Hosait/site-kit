import { Img } from '@/components/Img'
import { Logo } from '@/components/Logo'
import { RichText } from '@/components/RichText'
import { t } from '@/lib/i18n'
import { formatDate } from '@/lib/locales'
import { localePath, SITE_CONFIG, SITES, siteOrigin, type Locale, type SiteKey } from '@/lib/sites'
import type { Article, Media } from '@/payload-types'

/** Share links as plain addresses: nothing loads from the networks until the visitor clicks. */
function shareLinks(url: string, title: string, locale: Locale) {
  const s = t(locale)
  const u = encodeURIComponent(url)
  return [
    { label: `${s.shareOn} LinkedIn`, short: 'in', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: `${s.shareOn} Facebook`, short: 'f', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: `${s.shareOn} X`, short: 'X', href: `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(title)}` },
    { label: s.shareByEmail, short: '@', href: `mailto:?subject=${encodeURIComponent(title)}&body=${u}` },
  ]
}

/**
 * Article layout «aside»: the image (or the logo on ink when there is none) and share links on the
 * left; the kind and date, title, lead and text on the right.
 */
export function ArticleAside({ article, site, locale }: { article: Article; site: SiteKey; locale: Locale }) {
  const s = t(locale)
  const base = SITES[site].articleBase[locale]
  const kind = (SITE_CONFIG.articleKinds as Record<string, Record<string, string>>)[article.kind ?? '']?.[locale]
  const url = `${siteOrigin(site)}${localePath(locale, `${base}/${article.slug}`)}`
  const image = article.heroImage as Media | null | undefined
  return (
    <article className="wrap-wide grid gap-x-8 gap-y-8 pb-12 pt-8 md:grid-cols-2 md:pt-12">
      <div>
        {image ? (
          <figure>
            <Img media={image} priority sizes="(min-width: 48rem) 40vw, 100vw" className="w-full" />
            {image.credit && <figcaption className="t-small mt-2 text-ink/70">Foto: {image.credit}</figcaption>}
          </figure>
        ) : (
          <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-ink">
            <Logo tone="white" className="!h-16 md:!h-20" />
          </div>
        )}
      </div>
      <header className="self-center">
        <p className="t-eyebrow">
          {kind && (
            <>
              <a href={localePath(locale, base)}>{kind}</a>
              {' | '}
            </>
          )}
          <time dateTime={article.publishedAt ?? undefined}>{formatDate(article.publishedAt, locale)}</time>
        </p>
        <h1 className="t-h3 mt-4">{article.title}</h1>
        {article.lead && <p className="t-lead mt-6 text-brand-text">{article.lead}</p>}
      </header>
      <div>
        <p className="t-eyebrow">{s.share}</p>
        <ul className="mt-2 flex gap-1">
          {shareLinks(url, article.title, locale).map((l) => (
            <li key={l.short}>
              <a
                href={l.href}
                aria-label={l.label}
                rel="noopener noreferrer"
                target={l.href.startsWith('mailto:') ? undefined : '_blank'}
                className="flex size-11 items-center justify-center rounded-full bg-ink text-sm font-bold text-white no-underline hover:bg-brand-dark"
              >
                <span aria-hidden>{l.short}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <RichText data={article.content} site={site} locale={locale} />
      </div>
    </article>
  )
}
