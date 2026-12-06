import { CMSLink, LinkRow } from '@/components/CMSLink'
import { Img } from '@/components/Img'
import { RichText } from '@/components/RichText'
import type { Media, TextImageBlock } from '@/payload-types'
import { cn } from '@/utilities/ui'

import type { BlockProps } from './components'
import { Section } from './Section'

/**
 * Text beside an image. Layouts: «split» (half and half), «feature» (a large picture, large text)
 * and «panel» (the text in a tinted box, the picture level with the box's top). The links go under
 * the text, or under the picture, which then links to the first of them; on phones the picture
 * stands above the text or below it.
 */
export function TextImageComponent({ block, site, locale }: BlockProps<TextImageBlock>) {
  const imageRight = block.imagePosition === 'right'
  const feature = block.layout === 'feature'
  const panel = block.layout === 'panel'
  const underImage = block.linksPlacement === 'image' && !!block.links?.length
  const imageBelow = block.imageOnMobile === 'below'
  const picture = (
    <Img media={block.image as Media} sizes={feature ? '(min-width: 48rem) 55vw, 100vw' : '(min-width: 48rem) 36rem, 100vw'} className="w-full" />
  )
  return (
    <Section background={block.background}>
      <div className={cn('ti-grid grid gap-8 md:gap-12', panel ? 'items-start' : 'items-center', feature ? 'wrap-wide md:grid-cols-[1.2fr_1fr]' : panel ? 'wrap-wide md:grid-cols-[1.5fr_1fr]' : 'wrap md:grid-cols-2')}>
        <div className={cn(imageBelow ? 'order-2' : 'order-1', imageRight ? 'md:order-2' : 'md:order-1')}>
          <div className={cn('overflow-hidden', feature || panel ? 'rounded-sm' : 'rounded-2xl')}>
            {underImage ? (
              <CMSLink link={block.links![0].link} site={site} locale={locale} appearance="plain" className="block" decorative>
                {picture}
              </CMSLink>
            ) : (
              picture
            )}
          </div>
          {/* In a paragraph, so the links look like the site's links in running text. */}
          {underImage && (
            <p className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2">
              {block.links!.map((l, i) => (
                <CMSLink key={l.id ?? i} link={l.link} site={site} locale={locale} />
              ))}
            </p>
          )}
        </div>
        <div
          className={cn(
            imageBelow ? 'order-1' : 'order-2',
            imageRight ? 'md:order-1' : 'md:order-2',
            // The box starts with its heading: no space above the first element.
            panel && 'ti-panel self-stretch bg-muted p-[var(--panel-pad-mobile,2rem)] md:p-[var(--panel-pad,2.5rem)] [&_.prose-site>:first-child]:mt-0',
          )}
        >
          {block.eyebrow && <p className="t-eyebrow mb-3 text-brand-text">{block.eyebrow}</p>}
          {block.heading && <h2 className={cn(feature ? 't-display' : 't-h2', 'mb-6')}>{block.heading}</h2>}
          <RichText data={block.richText} site={site} locale={locale} className={cn(feature && 'prose-lg [&_p]:t-lead')} />
          {!underImage && <LinkRow links={block.links} site={site} locale={locale} className="mt-6" />}
        </div>
      </div>
    </Section>
  )
}
