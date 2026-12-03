import { robotsTxt } from '@/lib/seo'
import { indexable, isSiteKey, siteOrigin } from '@/lib/sites'

/** robots.txt per domene, med riktig sitemap. Bare eget domene i produksjon kan indekseres. */
// Svarer per forespørsel (Host avgjør nettsted); dataene bak er cachet i src/lib/data.ts.
export const dynamic = 'force-dynamic'

export async function GET(req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await params
  if (!isSiteKey(site)) return new Response('Not found', { status: 404 })
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
  return new Response(robotsTxt(indexable(host), siteOrigin(site)), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
