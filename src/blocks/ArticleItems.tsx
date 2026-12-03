import { Img } from '@/components/Img'
import { t } from '@/lib/i18n'
import { docPath } from '@/lib/links'
import { formatDate } from '@/lib/locales'
import type { Look } from '@/lib/looks'
import { siteHref, SITES, type Locale, type SiteKey } from '@/lib/sites'
import type { getArticles } from '@/lib/data'
import type { Media } from '@/payload-types'
import { cn } from '@/utilities/ui'

type Article = Awaited<ReturnType<typeof getArticles>>['docs'][number]
type Props = { docs: Article[]; look: Look<'articleFeed'>; site: SiteKey; locale: Locale }

/** The articles of an article feed, in the block's look. The title link covers the whole item. */
export function ArticleItems({ docs, look, site, locale }: Props) {
  const s = t(locale)
  const title = (a: Article) => {
    const path = docPath('articles', a, locale)
    const href = path ? siteHref(a.site as SiteKey, site, path) : null
    return href ? (
      <a href={href} className="text-ink no-underline after:absolute after:inset-0 group-hover:text-brand">
        {a.title}
      </a>
    ) : (
      a.title
    )
  }
  const date = (a: Article, className: string, withSite = true) => (
    <p className={cn('t-small uppercase tracking-wide text-ink/70', className)}>
      {formatDate(a.publishedAt, locale)}
      {withSite && ` | ${s.publishedBy} ${SITES[a.site as SiteKey].name}`}
    </p>
  )

  if (look === 'list') {
    return (
      <ul className="divide-y divide-ink/15 border-y border-ink/15">
        {docs.map((a) => (
          <li key={a.id} className="group relative py-6">
            {date(a, '')}
            <h3 className="t-h4 mt-2">{title(a)}</h3>
            {a.lead && <p className="mt-2 line-clamp-2 text-ink/80">{a.lead}</p>}
          </li>
        ))}
      </ul>
    )
  }

  if (look === 'editorial') {
    return (
      <ul className="grid gap-x-12 gap-y-16 md:grid-cols-2">
        {docs.map((a, i) => (
          <li key={a.id} className={cn('group relative flex flex-col', i % 2 === 1 && 'md:mt-24')}>
            {a.heroImage && (
              <div className="aspect-[4/3] overflow-hidden bg-muted">
                <Img media={a.heroImage as Media} cover sizes="(min-width: 48rem) 45vw, 100vw" />
              </div>
            )}
            {date(a, 'mt-5', false)}
            <h3 className="t-h3 mt-2">{title(a)}</h3>
            <span className="mt-4 underline underline-offset-4" aria-hidden>
              {s.readMore}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className="grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
      {docs.map((a) => (
        <li key={a.id} className="group relative flex flex-col">
          <div className="aspect-[16/10] overflow-hidden rounded-sm bg-muted">
            <Img
              media={a.heroImage as Media}
              cover
              sizes="(min-width: 64rem) 28rem, (min-width: 48rem) 50vw, 100vw"
              className="transition-transform duration-500 group-hover:scale-105"
            />
          </div>
          <h3 className="t-h4 mt-5">{title(a)}</h3>
          {a.lead && <p className="mt-3 line-clamp-3 text-ink/80">{a.lead}</p>}
          {date(a, 'mt-4')}
        </li>
      ))}
    </ul>
  )
}
