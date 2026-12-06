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
type Props = { docs: Article[]; look: Look<'articleFeed'>; site: SiteKey; locale: Locale; head?: boolean }

/** The articles of an article feed, in the block's look. The title link covers the whole item. */
export function ArticleItems({ docs, look, site, locale, head = true }: Props) {
  const s = t(locale)
  // The picture for lists («Bilde i oversikter») when the article has one, else its main picture.
  const pic = (a: Article) => (a.cardImage || a.heroImage) as Media
  const hrefOf = (a: Article) => {
    const path = docPath('articles', a, locale)
    return path ? siteHref(a.site as SiteKey, site, path) : null
  }
  const title = (a: Article) => {
    const href = hrefOf(a)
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

  if (look === 'table') {
    // `head` is false when the table continues one above it (the rows behind «Vis flere»).
    return (
      <table className="t-small w-full border-collapse text-left">
        {head && (
          <thead>
            <tr className="border-b border-ink/40">
              <th scope="col" className="py-2 pr-6 font-normal md:w-56">
                {s.date}
              </th>
              <th scope="col" className="py-2 font-normal">
                {s.headline}
              </th>
            </tr>
          </thead>
        )}
        <tbody>
          {docs.map((a) => {
            const href = hrefOf(a)
            return (
              <tr key={a.id} className="border-b border-ink/15">
                <td className="whitespace-nowrap py-1 pr-6 align-top uppercase md:w-56">{formatDate(a.publishedAt, locale)}</td>
                <td className="py-1">
                  {href ? (
                    <a href={href} className="flex min-h-11 items-center text-ink md:min-h-8">
                      {a.title}
                    </a>
                  ) : (
                    a.title
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }

  if (look === 'row') {
    return (
      <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {docs.map((a) => (
          <li key={a.id} className="group relative flex flex-col">
            {pic(a) && <Img media={pic(a)} sizes="(min-width: 64rem) 18rem, (min-width: 40rem) 45vw, 100vw" className="w-full" />}
            {date(a, 'mt-4', false)}
            <h3 className="t-h4 mt-2">{title(a)}</h3>
            <span className="mt-3 underline underline-offset-4" aria-hidden>
              {s.readMore}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  if (look === 'gallery') {
    // Each picture whole at its own shape (portraits stay portraits), centred in its column and as
    // wide as the column until it is 34rem tall. Title and «Read more» a little smaller than the text.
    return (
      <ul className="article-gallery grid gap-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-14">
        {docs.map((a) => (
          <li key={a.id} className="group relative flex flex-col text-[0.92em] leading-[1.2]">
            {pic(a) && (
              <Img media={pic(a)} sizes="(min-width: 64rem) 28rem, (min-width: 40rem) 45vw, 100vw" className="mx-auto h-auto max-h-[34rem] w-auto max-w-full" />
            )}
            <h3 className="mt-4 font-normal">{title(a)}</h3>
            <span className="mt-4 underline underline-offset-4" aria-hidden>
              {s.readMore}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  if (look === 'featured') {
    const [first, ...rest] = docs
    return (
      <div className="grid gap-x-12 gap-y-12 md:grid-cols-2">
        <article className="group relative flex flex-col">
          {pic(first) && (
            <div className="bg-tint p-6 md:p-10">
              <Img media={pic(first)} sizes="(min-width: 48rem) 40vw, 100vw" className="w-full" />
            </div>
          )}
          {date(first, 'mt-5', false)}
          <h3 className="t-h4 mt-2">{title(first)}</h3>
          <span className="mt-3 underline underline-offset-4" aria-hidden>
            {s.readMore}
          </span>
        </article>
        {rest.length > 0 && (
          <ul className="grid content-start gap-y-12">
            {rest.map((a) => (
              <li key={a.id} className="group relative flex flex-col">
                {pic(a) && <Img media={pic(a)} sizes="(min-width: 48rem) 25vw, 60vw" className="w-3/5" />}
                {date(a, 'mt-4', false)}
                <h3 className="t-h4 mt-2">{title(a)}</h3>
                <span className="mt-3 underline underline-offset-4" aria-hidden>
                  {s.readMore}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  if (look === 'editorial') {
    return (
      <ul className="grid gap-x-12 gap-y-16 md:grid-cols-2">
        {docs.map((a, i) => (
          <li key={a.id} className={cn('group relative flex flex-col', i % 2 === 1 && 'md:mt-24')}>
            {pic(a) && (
              <div className="aspect-[4/3] overflow-hidden bg-muted">
                <Img media={pic(a)} cover sizes="(min-width: 48rem) 45vw, 100vw" />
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
              media={pic(a)}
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
