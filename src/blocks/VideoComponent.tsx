import { RichText } from '@/components/RichText'
import { t } from '@/lib/i18n'
import type { VideoBlock } from '@/payload-types'
import { cn } from '@/utilities/ui'

import type { BlockProps } from './components'
import { Tags } from './extras'
import { hasSectionBg, sectionBg } from './variants'
import { VideoPlayer } from './VideoPlayer'

type TitleBlock = { blockType?: string; layout?: string | null; heading?: string | null } | null | undefined

/** A first block that shows the page's title itself: a hero, or a video with its heading beside it. */
export function carriesPageTitle(block: TitleBlock): boolean {
  return block?.blockType === 'hero' || (block?.blockType === 'video' && block.layout === 'beside' && Boolean(block.heading))
}

/**
 * A video that loads on click, with optional text and tags: under the video, or («beside») to its
 * right with the heading. At the top of a page the heading beside it is the page's title (h1).
 */
export function VideoComponent({ block, site, locale, isFirst }: BlockProps<VideoBlock>) {
  const strings = t(locale)
  const beside = block.layout === 'beside'
  const H = beside && isFirst ? 'h1' : 'h2'
  const text = (block.richText || block.tags) && (
    <>
      {block.richText && <RichText data={block.richText} site={site} locale={locale} />}
      <Tags tags={block.tags} />
    </>
  )

  return (
    <section className={cn(hasSectionBg(block.background) ? 'py-16 md:py-24' : 'py-10 md:py-16', sectionBg(block.background))}>
      {beside ? (
        <div className="wrap-wide grid items-start gap-8 md:grid-cols-2 md:gap-12">
          <VideoPlayer block={block} strings={strings} noteBelow />
          <div className="kit-video-text space-y-6">
            {block.heading && <H className="t-h3">{block.heading}</H>}
            {text}
          </div>
        </div>
      ) : (
        <div className="wrap">
          {block.heading && <h2 className="t-h3 mb-6">{block.heading}</h2>}
          <VideoPlayer block={block} strings={strings} />
          {text && <div className="mt-6 space-y-6">{text}</div>}
        </div>
      )}
    </section>
  )
}
