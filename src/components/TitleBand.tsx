import Link from 'next/link'

/**
 * The «band» page title: the name of the page's top-level section in a grey band, as the page's h1.
 * On a page below that section the name links to it, since the band takes the breadcrumbs' place.
 */
export function TitleBand({ text, href }: { text: string; href?: string }) {
  return (
    <div className="site-title-band bg-muted py-[var(--title-band-pad-mobile,2.5rem)] text-center md:py-[var(--title-band-pad,3.5rem)]">
      <div className="wrap-wide">
        <h1 className="t-display">
          {href ? (
            <Link href={href} className="text-inherit no-underline hover:underline">
              {text}
            </Link>
          ) : (
            text
          )}
        </h1>
      </div>
    </div>
  )
}
