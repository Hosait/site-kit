import { LinkRow } from '@/components/CMSLink'
import { Img } from '@/components/Img'
import type { Locale, SiteKey } from '@/lib/sites'
import type { HeroBlock, Media } from '@/payload-types'
import { cn } from '@/utilities/ui'

import { Eyebrow } from './Eyebrow'
import { alignClass } from './variants'

/**
 * Hero «panel»: the photo on the left, the text in a tinted panel of the same height on the right.
 * Gap, inner space, the photo's shape and full width on phones come from the theme (heroPanel).
 */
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
    <section className="wrap-wide grid gap-[var(--hero-panel-gap-mobile,0.75rem)] py-6 max-md:px-[var(--hero-panel-edge-mobile,var(--gutter-mobile,1rem))] md:grid-cols-2 md:gap-[var(--hero-panel-gap,0.75rem)] md:py-8">
      <div className="relative aspect-[var(--hero-panel-ratio-mobile,4/3)] overflow-hidden md:aspect-[var(--hero-panel-ratio,auto)] md:min-h-80">
        <Img media={media} priority={isFirst} cover sizes="(min-width: 48rem) 50vw, 100vw" />
      </div>
      <div className="bg-tint p-[var(--hero-panel-pad-mobile,2rem_1.5rem)] md:p-[var(--hero-panel-pad,3rem_2.5rem)]">
        <Eyebrow text={block.eyebrow} highlight={block.eyebrowHighlight} link={block.eyebrowLink} site={site} locale={locale} className="mb-4" />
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
    <section className="hero-aside wrap-wide grid gap-x-8 gap-y-8 pb-6 pt-[var(--article-top-mobile,2rem)] md:grid-cols-[7fr_9fr] md:gap-x-20 md:pt-[var(--article-top,3rem)]">
      <Img media={media} priority={isFirst} sizes="(min-width: 48rem) 40vw, 100vw" className="w-full" />
      <div className="self-center">
        <Eyebrow text={block.eyebrow} highlight={block.eyebrowHighlight} link={block.eyebrowLink} site={site} locale={locale} className="mb-4" />
        {block.heading && <H className={cn('t-h3 t-title', alignClass(block.align))}>{block.heading}</H>}
        {block.text && <p className={cn('t-lead mt-6', alignClass(block.align))}>{block.text}</p>}
        <LinkRow links={block.links} site={site} locale={locale} className={cn('mt-8', block.align === 'center' && 'justify-center')} />
      </div>
    </section>
  )
}
