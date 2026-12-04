import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import Link from 'next/link'
import { notFound, permanentRedirect, redirect } from 'next/navigation'

import { ArticleView } from '@/components/ArticleView'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { PageContents } from '@/components/PageContents'
import { Shell } from '@/components/Shell'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import { carriesPageTitle } from '@/blocks/VideoComponent'
import { getAllRoutes, getAlternatePaths, getArticle, getKindListings, getPage, getRedirects } from '@/lib/data'
import { t } from '@/lib/i18n'
import { getTheme } from '@/lib/site-theme'
import { pageContents } from '@/lib/page-contents'
import { docPath, resolveLink } from '@/lib/links'
import { buildMetadata, jsonLdFor } from '@/lib/seo'
import { DEFAULT_LOCALE, isLocale, isSiteKey, type Locale, localePath, SITE_KEYS, type SiteKey, SITES } from '@/lib/sites'
import type { Article, Page as PageDoc } from '@/payload-types'
import { otherLocale } from '@/lib/locales'

type Params = Promise<{ site: string; locale: string; path?: string[] }>

/**
 * Ved bygging finnes ingen database (Hosait bygger i en isolert container), så listen kan
 * være tom. Sider genereres da ved første besøk og caches til innholdet endres.
 */
export async function generateStaticParams() {
  try {
    const params: { site: string; locale: string; path: string[] }[] = []
    for (const site of SITE_KEYS) {
      for (const r of await getAllRoutes(site)) {
        const path = r.collection === 'pages' ? r.value : `${SITES[site].articleBase[r.locale]}/${r.value}`
        params.push({ site, locale: r.locale, path: path ? path.split('/') : [] })
      }
    }
    return params
  } catch {
    return []
  }
}

type Resolved =
  | { kind: 'page'; doc: PageDoc }
  | { kind: 'article'; doc: Article }
  | { kind: 'redirect'; to: string; permanent: boolean }
  | null

async function resolve(site: SiteKey, locale: string, segments: string[], draft: boolean): Promise<Resolved> {
  const path = segments.map(decodeURIComponent).join('/').normalize('NFC')
  const fullPath = locale === '_' ? `/${path}` : `/${locale}${path ? `/${path}` : ''}`

  if (isLocale(locale)) {
    const page = await getPage(site, locale, path, draft)
    if (page) return { kind: 'page', doc: page }
    const base = SITES[site].articleBase[locale]
    if (segments.length === 2 && path.startsWith(`${base}/`)) {
      const article = await getArticle(site, locale, path.slice(base.length + 1), draft)
      if (article) return { kind: 'article', doc: article }
    }
  }

  // Omdirigeringer fra gamle adresser (administreres i CMS-et).
  const redirects = await getRedirects(isLocale(locale) ? locale : DEFAULT_LOCALE)
  const match = redirects.find(
    (r) => (!r.site || r.site === site) && r.from.replace(/\/$/, '').normalize('NFC') === fullPath.replace(/\/$/, ''),
  )
  if (match) {
    const to = resolveLink(
      match.to as never,
      site,
      isLocale(locale) ? locale : DEFAULT_LOCALE,
    )
    if (to) return { kind: 'redirect', to, permanent: (match as { permanent?: boolean }).permanent !== false }
  }
  return null
}

export default async function Page({ params }: { params: Params }) {
  const { site: siteParam, locale, path = [] } = await params
  if (!isSiteKey(siteParam)) notFound()
  const site = siteParam
  const { isEnabled: draft } = await draftMode()

  const found = await resolve(site, locale, path, draft)
  if (!found) notFound()
  if (found.kind === 'redirect') {
    if (found.permanent) permanentRedirect(found.to)
    redirect(found.to)
  }

  const loc = locale as Locale
  const collection = found.kind === 'page' ? 'pages' : 'articles'
  const alternates = await getAlternatePaths(collection, found.doc.id)
  const other = otherLocale(loc)
  const otherValue = other ? alternates[other] : undefined
  const alternateHref =
    !other || otherValue === undefined
      ? null
      : collection === 'pages'
        ? localePath(other, otherValue)
        : localePath(other, `${SITES[site].articleBase[other]}/${otherValue}`)

  const jsonLd = jsonLdFor({ site, locale: loc, kind: found.kind, doc: found.doc })

  // Brødsmuler for undersider: tittelen til hver forelder langs stien.
  const crumbs: { title: string; href: string }[] = []
  if (found.kind === 'page' && found.doc.path) {
    const parts = found.doc.path.split('/')
    for (let i = 1; i < parts.length; i++) {
      const prefix = parts.slice(0, i).join('/')
      const ancestor = await getPage(site, loc, prefix)
      if (ancestor) crumbs.push({ title: ancestor.title, href: localePath(loc, prefix) })
    }
  }
  // «Lenke tilbake til siden over»: a link to the parent above the page's content.
  const back = found.kind === 'page' && found.doc.backLink ? crumbs.at(-1) : undefined
  // Sider uten toppseksjon får tittelen som h1 (dagens nettsted mangler h1 på flere sider).
  const needsTitle = found.kind === 'page' && !carriesPageTitle(found.doc.layout?.[0] as never)
  const theme = await getTheme(draft)
  // «band»: the top-level section's name in a grey band instead of breadcrumbs (never on the home page).
  // The band is the page's h1, as on the sites this look comes from; the page's own title and a hero's
  // heading follow as h2. A top-level page without a hero has only the band.
  // «Uten bånd øverst» leaves it out on one page.
  const band = theme.pageTitle === 'band' && found.kind === 'page' && Boolean(found.doc.path) && !found.doc.hideBand
  // «Tekst i båndet» replaces the top-level page's title there; the page's own title then shows as usual.
  const bandText = (found.kind === 'page' && found.doc.bandTitle) || crumbs[0]?.title || found.doc.title
  const bandIsTitle = band && needsTitle && crumbs.length === 0 && bandText === found.doc.title
  // «Innholdsliste ved siden av teksten»: the headings in the page's text, listed beside it from the
  // first section that has one (the sections above stay full width). Two headings at least.
  const layout = found.kind === 'page' ? (found.doc.layout ?? []) : []
  const contents = found.kind === 'page' && found.doc.contents ? pageContents(layout) : null
  const listed = contents && contents.items.length >= 2 ? contents : null
  const blockProps = { site, locale: loc, pageId: found.doc.id, draft, looks: theme.blocks }

  return (
    <Shell site={site} locale={loc} alternateHref={alternateHref} analytics={{ kind: found.kind, id: found.doc.id }} draft={draft}>
      {draft && <LivePreviewListener />}
      {band ? (
        <div className="site-title-band bg-muted py-[var(--title-band-pad-mobile,2.5rem)] text-center md:py-[var(--title-band-pad,3.5rem)]">
          <div className="wrap-wide">
            <h1 className="t-display">{bandText}</h1>
          </div>
        </div>
      ) : (
        // A theme with the band has no breadcrumbs, also on a page without the band.
        theme.pageTitle !== 'band' && crumbs.length > 0 && <Breadcrumbs crumbs={crumbs} locale={loc} home={localePath(loc, '')} />
      )}
      {back && (
        <div className="wrap-wide pt-8 md:pt-12">
          <Link href={back.href} className="kit-back-link inline-flex min-h-11 items-center gap-2">
            <span aria-hidden="true">←</span>
            {t(loc).backTo} {back.title}
          </Link>
        </div>
      )}
      {needsTitle && !bandIsTitle && (
        <div className="wrap-wide pb-2 pt-10 md:pt-16">
          {band ? <h2 className="t-display">{found.doc.title}</h2> : <h1 className="t-display">{found.doc.title}</h1>}
        </div>
      )}
      {found.kind === 'page' && listed ? (
        <>
          <RenderBlocks blocks={layout.slice(0, listed.start)} {...blockProps} first={!band} />
          <PageContents items={listed.items} label={t(loc).inThisPage} variant="bar" />
          <div className="page-contents">
            <div className="hidden pt-[var(--space-m,1.75rem)] xl:block">
              <PageContents items={listed.items} label={t(loc).inThisPage} variant="side" />
            </div>
            <div className="page-col">
              <RenderBlocks blocks={layout.slice(listed.start)} {...blockProps} first={!band && listed.start === 0} offset={listed.start} />
            </div>
          </div>
        </>
      ) : found.kind === 'page' ? (
        <RenderBlocks blocks={layout} {...blockProps} first={!band} />
      ) : (
        <ArticleView
          article={found.doc}
          site={site}
          locale={loc}
          layout={theme.article?.layout}
          related={theme.article?.related}
          image={theme.article?.image}
          listPath={theme.article?.layout === 'aside' ? (await getKindListings(site, loc))[found.doc.kind ?? ''] : undefined}
        />
      )}
      {jsonLd.map((data, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
      ))}
    </Shell>
  )
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { site, locale, path = [] } = await params
  if (!isSiteKey(site) || !isLocale(locale)) return {}
  const { isEnabled: draft } = await draftMode()
  const found = await resolve(site, locale, path, draft)
  if (!found || found.kind === 'redirect') return {}
  const collection = found.kind === 'page' ? 'pages' : 'articles'
  const alternates = await getAlternatePaths(collection, found.doc.id)
  return buildMetadata({
    site,
    locale,
    doc: found.doc,
    path: docPath(collection, found.doc, locale) ?? `/${locale}`,
    alternates: Object.fromEntries(
      Object.entries(alternates).map(([l, v]) => [
        l,
        collection === 'pages'
          ? localePath(l as Locale, v!)
          : localePath(l as Locale, `${SITES[site].articleBase[l as Locale]}/${v}`),
      ]),
    ),
  })
}
