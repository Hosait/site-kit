import { Img } from '@/components/Img'
import { getChildPages, type ChildPage } from '@/lib/data'
import { t } from '@/lib/i18n'
import { localePath, type Locale } from '@/lib/sites'
import type { ChildPagesBlock, Media } from '@/payload-types'
import { cn } from '@/utilities/ui'
import type { BlockProps } from './components'
import { Section } from './Section'
import { siteLook } from './variants'

/* ---------- Undersider (katalog, systemløsninger, referanser) ---------- */

function ChildCard({ page, locale }: { page: ChildPage; locale: Locale }) {
  return (
    <li className="kit-card group relative flex flex-col overflow-hidden rounded-sm bg-white ring-1 ring-ink/10 transition-shadow hover:shadow-lg">
      <div className="aspect-[4/3] overflow-hidden bg-muted">
        {page.image ? (
          <Img
            media={page.image as Media}
            sizes="(min-width: 64rem) 22rem, (min-width: 40rem) 50vw, 100vw"
            className="size-full object-contain p-4 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div aria-hidden className="flex size-full items-center justify-center text-4xl font-bold text-tint">
            {page.title.slice(0, 1)}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="t-h4 !text-xl">
          <a href={localePath(locale, page.path)} className="text-ink no-underline after:absolute after:inset-0 group-hover:text-brand">
            {page.title}
          </a>
        </h3>
        {page.summary && <p className="t-small text-ink/75">{page.summary}</p>}
      </div>
    </li>
  )
}

/** The «list» look: the pages as a plain list of links between lines, no pictures or headings. */
export function ChildLinks({ pages, locale }: { pages: ChildPage[]; locale: Locale }) {
  return (
    <ul className="kit-child-links max-w-3xl divide-y divide-current/20 border-y border-current/20">
      {pages.map((p) => (
        <li key={p.id}>
          <a href={localePath(locale, p.path)} className="t-h4 flex min-h-11 items-center py-3 no-underline hover:underline">
            {p.title}
          </a>
        </li>
      ))}
    </ul>
  )
}

export async function ChildPagesComponent({ block, site, locale, pageId }: BlockProps<ChildPagesBlock> & { pageId?: number }) {
  const parent = typeof block.parent === 'object' && block.parent ? block.parent.id : (block.parent ?? pageId)
  if (!parent) return null
  const depth = block.depth === '2' ? 2 : 1
  const pages = await getChildPages(site, locale, parent, depth)
  if (!pages.length) return null
  const cols = { '2': 'sm:grid-cols-2', '3': 'sm:grid-cols-2 lg:grid-cols-3', '4': 'sm:grid-cols-2 lg:grid-cols-4' }[block.columns ?? '3']
  const grouped = depth === 2 && pages.some((p) => p.children.length)
  const list = siteLook('childPages', block.look) === 'list'
  const items = (ps: ChildPage[]) =>
    list ? (
      <ChildLinks pages={ps} locale={locale} />
    ) : (
      <ul className={cn('grid gap-5', cols)}>
        {ps.map((p) => (
          <ChildCard key={p.id} page={p} locale={locale} />
        ))}
      </ul>
    )

  return (
    <Section background={block.background}>
      <div className="wrap-wide">
        {block.heading && <h2 className={cn('t-h2', list ? 'mb-6' : 'mb-4')}>{block.heading}</h2>}
        {block.intro && <p className="t-lead mb-10 max-w-3xl">{block.intro}</p>}
        {grouped ? (
          <div className="space-y-14">
            {pages.map((group) => (
              <section key={group.id} aria-labelledby={`grp-${group.id}`}>
                <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-ink/10 pb-3">
                  <h3 id={`grp-${group.id}`} className="t-h3">
                    {group.title}
                  </h3>
                  <a href={localePath(locale, group.path)} className="link-arrow shrink-0">
                    {t(locale).readMore}
                  </a>
                </div>
                {group.children.length > 0 && items(group.children)}
              </section>
            ))}
          </div>
        ) : (
          items(pages)
        )}
      </div>
    </Section>
  )
}
