import { ArticleFeedComponent } from '@/blocks/components'
import { ArticleAside } from '@/components/ArticleAside'
import { Img } from '@/components/Img'
import { RichText } from '@/components/RichText'
import { t } from '@/lib/i18n'
import { SITES, type Locale, type SiteKey } from '@/lib/sites'
import type { Article, Media } from '@/payload-types'
import type { ArticleImage, ArticleLayout, ArticleRelated } from '@/lib/theme-tokens'
import { formatDate } from '@/lib/locales'

/** Kunngjøring/fagbloggartikkel: tittel, ingress, hovedbilde, brødtekst og relaterte artikler (site/theme.json `article`). */
export function ArticleView({
  article,
  site,
  locale,
  layout = 'stacked',
  related = 'show',
  image,
  listPath,
}: {
  article: Article
  site: SiteKey
  locale: Locale
  layout?: ArticleLayout
  related?: ArticleRelated
  image?: ArticleImage
  /** The page that lists this kind of article (aside layout): its kind links there. */
  listPath?: string
}) {
  const s = t(locale)
  const publisher = SITES[article.site as SiteKey]
  if (layout === 'aside') {
    return (
      <>
        <ArticleAside article={article} site={site} locale={locale} image={image} listPath={listPath} />
        {related === 'show' && <Related site={site} locale={locale} />}
      </>
    )
  }
  return (
    <>
      <article>
        <header className="wrap-text pb-8 pt-[var(--article-top-mobile,2.5rem)] md:pt-[var(--article-top,5rem)]">
          <p className="t-small uppercase tracking-wide text-ink/70">
            <time dateTime={article.publishedAt ?? undefined}>{formatDate(article.publishedAt, locale)}</time> | {s.publishedBy}{' '}
            {publisher.name}
          </p>
          <h1 className="t-h2 t-title mt-4">{article.title}</h1>
          {article.lead && <p className="t-lead mt-6">{article.lead}</p>}
        </header>
        {article.heroImage && (
          <figure className="wrap mb-10">
            <Img media={article.heroImage as Media} priority sizes="(min-width: 72rem) 72rem, 100vw" className="w-full rounded-sm" />
            {(article.heroImage as Media).credit && (
              <figcaption className="t-small mt-2 text-ink/70">Foto: {(article.heroImage as Media).credit}</figcaption>
            )}
          </figure>
        )}
        <div className="wrap-text pb-[var(--article-bottom-mobile,3rem)] md:pb-[var(--article-bottom,3rem)]">
          <RichText data={article.content} site={site} locale={locale} />
        </div>
      </article>
      {related === 'show' && <Related site={site} locale={locale} />}
    </>
  )
}

/** Three other articles from the site, under the article. */
function Related({ site, locale }: { site: SiteKey; locale: Locale }) {
  return (
    <aside className="border-t border-ink/10">
      <ArticleFeedComponent
        block={{ blockType: 'articleFeed', heading: t(locale).related, sites: [site], kind: 'all', limit: 3 }}
        site={site}
        locale={locale}
      />
    </aside>
  )
}
