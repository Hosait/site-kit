import { CMSLink } from '@/components/CMSLink'
import { resolveLink, type LinkValue } from '@/lib/links'
import type { Locale, SiteKey } from '@/lib/sites'
import { cn } from '@/utilities/ui'

/**
 * A small label above a heading; `highlight` is the part drawn in the brand colour. With `link`
 * (and the page's site and locale) the label leads there, with a 44 px tap height.
 */
export function Eyebrow({
  text,
  highlight,
  className,
  as: Tag = 'p',
  link,
  site,
  locale,
}: {
  text?: string | null
  highlight?: string | null
  className?: string
  as?: 'p' | 'span'
  link?: LinkValue | null
  site?: SiteKey
  locale?: Locale
}) {
  if (!text && !highlight) return null
  // «TODAY WE BUILD A BRIGHTER FUTURE» med «WE BUILD A BRIGHTER» i blått.
  const full = text ?? ''
  const idx = highlight ? full.toLowerCase().indexOf(highlight.toLowerCase()) : -1
  const content =
    idx >= 0 ? (
      <>
        {full.slice(0, idx)}
        <span className="text-brand-text">{full.slice(idx, idx + highlight!.length)}</span>
        {full.slice(idx + highlight!.length)}
      </>
    ) : (
      <>
        {full} {highlight && <span className="text-brand-text">{highlight}</span>}
      </>
    )
  const linked = link && site && locale && resolveLink(link, site, locale)
  return (
    <Tag className={cn('t-eyebrow', Tag === 'span' && 'block', className)}>
      {linked ? (
        <CMSLink
          link={link}
          site={site}
          locale={locale}
          appearance="plain"
          className="-my-2.5 inline-block py-2.5"
        >
          {content}
        </CMSLink>
      ) : (
        content
      )}
    </Tag>
  )
}
