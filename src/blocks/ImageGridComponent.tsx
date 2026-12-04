import { CMSLink } from '@/components/CMSLink'
import { Img } from '@/components/Img'
import { resolveLink } from '@/lib/links'
import type { ImageGridBlock, Media } from '@/payload-types'
import { cn } from '@/utilities/ui'

import type { BlockProps } from './components'
import { Section } from './Section'
import { siteLook } from './variants'

/**
 * Pictures in a grid. «Bilder i samme form» crops them to one shape; «ikoner» shows each whole,
 * small, and keeps several in a row on phones (goal icons, badges). A picture with «Lenke» links
 * there, named by its alt text, else by the link's text.
 */
export function ImageGridComponent({ block, site, locale }: BlockProps<ImageGridBlock>) {
  // Icons are shown whole and stay several in a row on phones; photos share one cropped shape.
  const icons = siteLook('imageGrid', block.look) === 'icons'
  const cols = icons
    ? { '2': 'grid-cols-2', '3': 'grid-cols-3', '4': 'grid-cols-2 sm:grid-cols-4' }[block.columns ?? '3']
    : { '2': 'sm:grid-cols-2', '3': 'sm:grid-cols-2 lg:grid-cols-3', '4': 'sm:grid-cols-2 lg:grid-cols-4' }[block.columns ?? '3']
  return (
    <Section background={block.background}>
      <div className="wrap-wide">
        {block.heading && <h2 className="t-h3 mb-8">{block.heading}</h2>}
        <ul className={cn('grid gap-4 md:gap-6', cols)}>
          {(block.images ?? []).map((im, i) => {
            const media = im.image as Media
            const pic = icons ? (
              <Img media={media} sizes="(min-width: 64rem) 15vw, 33vw" className="mx-auto h-auto w-full max-w-[12.5rem]" />
            ) : (
              <div className="aspect-[4/3] overflow-hidden rounded-sm bg-muted">
                <Img media={media} cover sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 50vw, 100vw" />
              </div>
            )
            return (
              <li key={im.id ?? i}>
                <figure>
                  {resolveLink(im.link, site, locale) ? (
                    <CMSLink link={im.link} site={site} locale={locale} className="block">
                      {pic}
                      {!media?.alt && im.link?.label && <span className="sr-only">{im.link.label}</span>}
                    </CMSLink>
                  ) : (
                    pic
                  )}
                  {im.caption && <figcaption className="t-small mt-2 text-ink/70">{im.caption}</figcaption>}
                </figure>
              </li>
            )
          })}
        </ul>
      </div>
    </Section>
  )
}
