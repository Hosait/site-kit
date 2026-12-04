import { LinkRow } from '@/components/CMSLink'
import { Img } from '@/components/Img'
import type { Locale, SiteKey } from '@/lib/sites'
import type { HeroBlock, Media } from '@/payload-types'
import { cn } from '@/utilities/ui'

import { Eyebrow } from './Eyebrow'
import { alignClass } from './variants'

/** Hero «panel»: the photo on the left, the text in a tinted panel of the same height on the right. */
export function HeroPanel({
  block,
  media,
  H,
  site,
  locale,
  isFirst,
}: {
  block: HeroBlock
  media: Media
  H: 'h1' | 'h2' | 'p'
  site: SiteKey
  locale: Locale
  isFirst?: boolean
}) {
  return (
    <section className="wrap-wide grid gap-3 py-6 md:grid-cols-2 md:py-8">
      <div className="relative aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-80">
        <Img media={media} priority={isFirst} cover sizes="(min-width: 48rem) 50vw, 100vw" />
      </div>
      <div className="bg-tint px-6 py-8 md:px-10 md:py-12">
        <Eyebrow text={block.eyebrow} highlight={block.eyebrowHighlight} className="mb-4" />
        {block.heading && <H className={cn('t-h2', alignClass(block.align))}>{block.heading}</H>}
        {block.text && <p className={cn('t-lead mt-6', alignClass(block.align))}>{block.text}</p>}
        <LinkRow links={block.links} site={site} locale={locale} className={cn('mt-8', block.align === 'center' && 'justify-center')} />
      </div>
    </section>
  )
}

/**
 * Hero «aside» («Bilde til venstre, tekst ved siden av»): the article layout's columns and spaces
 * (ArticleAside), so a page like a case study starts as the site's articles do.
 */
export function HeroAside({ block, media, H, site, locale, isFirst }: { block: HeroBlock; media: Media; H: 'h1' | 'h2' | 'p'; site: SiteKey; locale: Locale; isFirst?: boolean }) {
  return (
    <section className="wrap-wide grid gap-x-8 gap-y-8 pb-6 pt-[var(--article-top-mobile,2rem)] md:grid-cols-[7fr_9fr] md:gap-x-20 md:pt-[var(--article-top,3rem)]">
      <Img media={media} priority={isFirst} sizes="(min-width: 48rem) 40vw, 100vw" className="w-full" />
      <div className="self-center">
        <Eyebrow text={block.eyebrow} highlight={block.eyebrowHighlight} className="mb-4" />
        {block.heading && <H className={cn('t-h3 t-title', alignClass(block.align))}>{block.heading}</H>}
        {block.text && <p className={cn('t-lead mt-6', alignClass(block.align))}>{block.text}</p>}
        <LinkRow links={block.links} site={site} locale={locale} className={cn('mt-8', block.align === 'center' && 'justify-center')} />
      </div>
    </section>
  )
}
