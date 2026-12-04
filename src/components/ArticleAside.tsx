import { ICONS, MAIL_MARK, Mark } from '@/blocks/extras'
import { Img } from '@/components/Img'
import { Logo } from '@/components/Logo'
import { RichText } from '@/components/RichText'
import { t } from '@/lib/i18n'
import { formatDate } from '@/lib/locales'
import { localePath, SITE_CONFIG, SITES, siteOrigin, type Locale, type SiteKey } from '@/lib/sites'
import type { ArticleImage } from '@/lib/theme-tokens'
import type { Article, Media } from '@/payload-types'

/** Share links as plain addresses: nothing loads from the networks until the visitor clicks. */
function shareLinks(url: string, title: string, locale: Locale) {
  const s = t(locale)
  const u = encodeURIComponent(url)
  return [
    { label: `${s.shareOn} LinkedIn`, key: 'linkedin', icon: ICONS.linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: `${s.shareOn} Facebook`, key: 'facebook', icon: ICONS.facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: `${s.shareOn} X`, key: 'x', icon: ICONS.x, href: `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(title)}` },
    { label: s.shareByEmail, key: 'email', icon: <Mark d={MAIL_MARK} />, href: `mailto:?subject=${encodeURIComponent(title)}&body=${u}` },
  ]
}

/**
 * Article layout «aside»: the image (or the logo on ink when there is none) and share links on the
 * left; the kind and date, title and lead on the right, and the text on the right below the share links. `image` is the theme's article.image:
 * the picture at its own shape, or an upright 3:4 cut around its focal point. The kind links to the
 * page that lists that kind (`listPath`, see getKindListings), else to the articles' address.
 */
export function ArticleAside({
  article,
  site,
  locale,
  image: shape,
  listPath,
}: {
  article: Article
  site: SiteKey
  locale: Locale
  image?: ArticleImage
  listPath?: string
}) {
  const s = t(locale)
  const base = SITES[site].articleBase[locale]
  const kind = (SITE_CONFIG.articleKinds as Record<string, Record<string, string>>)[article.kind ?? '']?.[locale]
  const url = `${siteOrigin(site)}${localePath(locale, `${base}/${article.slug}`)}`
  const image = article.heroImage as Media | null | undefined
  // Cut to 3:4, a wider picture is drawn wider than its column: ask for a file that wide.
  const zoom = shape === 'portrait' && image?.width && image.height ? Math.max(1, image.width / image.height / 0.75) : 1
  const sizes = `(min-width: 48rem) ${Math.round(40 * zoom)}vw, ${Math.round(100 * zoom)}vw`
  return (
    <article className="wrap-wide grid gap-x-8 gap-y-8 pb-[var(--article-bottom-mobile,3rem)] pt-[var(--article-top-mobile,2rem)] md:grid-cols-[7fr_9fr] md:gap-x-20 md:pb-[var(--article-bottom,3rem)] md:pt-[var(--article-top,3rem)]">
      <div>
        {image ? (
          <figure>
            {shape === 'portrait' ? (
              <div className="aspect-[3/4] overflow-hidden">
                <Img media={image} priority cover sizes={sizes} />
              </div>
            ) : (
              <Img media={image} priority sizes="(min-width: 48rem) 40vw, 100vw" className="w-full" />
            )}
            {image.credit && <figcaption className="t-small mt-2 text-ink/70">Foto: {image.credit}</figcaption>}
          </figure>
        ) : (
          <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-ink">
            <Logo tone="white" className="!h-16 md:!h-20" />
          </div>
        )}
      </div>
      {/* article.titleLift raises the block above the picture's middle: a bottom margin twice the lift.
          The grid puts 2rem between rows: the theme's spaces above the title (phones) and the share
          buttons replace it. */}
      <header className="mt-[calc(var(--article-title-top-mobile,2rem)_-_2rem)] self-center md:mb-[calc(2*var(--article-title-lift,0rem))] md:mt-0 md:pl-[var(--article-title-inset,0rem)]">
        <p className="t-eyebrow">
          {kind && (
            <>
              <a href={localePath(locale, listPath ?? base)}>{kind}</a>
              {' | '}
            </>
          )}
          <time dateTime={article.publishedAt ?? undefined}>{formatDate(article.publishedAt, locale)}</time>
        </p>
        <h1 className="t-h3 t-title mt-4">{article.title}</h1>
        {article.lead && <p className="t-lead mt-6 text-brand-text">{article.lead}</p>}
      </header>
      <div className="mt-[calc(var(--article-share-top-mobile,2rem)_-_2rem)] md:mt-[calc(var(--article-share-top,2rem)_-_2rem)]">
        <p className="t-eyebrow">{s.share}</p>
        <ul className="mt-2 flex gap-[var(--share-gap,0.25rem)]">
          {shareLinks(url, article.title, locale).map((l) => (
            <li key={l.key}>
              <a
                href={l.href}
                aria-label={l.label}
                rel="noopener noreferrer"
                target={l.href.startsWith('mailto:') ? undefined : '_blank'}
                className="flex size-[max(2.75rem,var(--share-size-mobile,2.75rem))] items-center justify-center rounded-full bg-ink text-white no-underline hover:bg-brand-dark md:size-[max(2.75rem,var(--share-size,2.75rem))]"
              >
                {l.icon}
              </a>
            </li>
          ))}
        </ul>
      </div>
      {/* On wide screens the text starts in a row of its own, below the share links. The theme's
          article.textTop replaces the grid's 2rem above it. */}
      <div className="mt-[calc(var(--article-text-top-mobile,2rem)_-_2rem)] md:col-start-2 md:row-start-3 md:mt-[calc(var(--article-text-top,2rem)_-_2rem)]">
        <RichText data={article.content} site={site} locale={locale} />
      </div>
    </article>
  )
}
