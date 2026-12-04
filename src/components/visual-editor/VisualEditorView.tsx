import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { pageBlocks } from '@/blocks/configs'
import { canChangeAppearance } from '@/collections/Appearance'
import { menuFields } from '@/collections/SiteSettings'
import { AI, DEFAULT_SITE, SINGLE_SITE, type Locale } from '@/lib/sites'
import { aiSettings, aiSetup } from '@/lib/ai-edit/usage'
import { canEditContent } from '@/access/siteAccess'
import { previewUrl } from '@/lib/preview'
import { BASE_THEME, getTheme } from '@/lib/site-theme'
import type { Theme } from '@/lib/theme'
import type { Family } from '@/lib/theme-tokens'
import { buildEditorConfig, translateEditorConfig } from '@/lib/visual-editor/schema'
import { tr } from '@/lib/admin-i18n'
import { sectionFromQuery } from '@/lib/visual-editor/edit-on-page'
import type { User } from '@/payload-types'
import * as siteFonts from '@site/fonts'

import { TabTitle } from '../admin/TabTitle'
import { VisualEditor, type Swatch } from './VisualEditor'

/** Section backgrounds as the visitor sees them (globals.css `.bg-section-*`, colours from the latest theme draft). */
function swatches(c: Partial<Theme['colors']>, t: (nb: string) => string): Swatch[] {
  const list = [
    { value: 'none', label: 'Ingen', color: c.background ?? '#ffffff' },
    { value: 'muted', label: 'Lys grå', color: c.muted ?? '#f4f5f7' },
    { value: 'tint', label: 'Lys merkefarge', color: c.tint ?? '#dbe7fb' },
    { value: 'dark', label: 'Mørk', color: c.ink ?? '#14213d' },
    { value: 'brand', label: 'Merkefarge', color: c.brandDark ?? '#163e7a' },
  ]
  return list.map((w) => ({ ...w, label: t(w.label) }))
}

/**
 * «Visuell redigering» (/admin/visual/pages/:id): the page's real frontend in a frame, with
 * sections, text and images edited on top of it. It saves to the same `layout` as the form.
 */
export async function VisualEditorView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale } = initPageResult
  const segments = (params?.segments as string[] | undefined) ?? []
  const id = segments[2]
  const adminRoute = req.payload.config.routes.admin
  if (!req.user) redirect(`${adminRoute}/login?redirect=${encodeURIComponent(`${adminRoute}/visual/pages/${id ?? ''}`)}`)
  if (!id || !/^\d+$/.test(id)) redirect(`${adminRoute}/collections/pages`)

  const page = await req.payload
    .findByID({ collection: 'pages', id, draft: true, depth: 0, locale: locale?.code as Locale | undefined, user: req.user, overrideAccess: false, select: { title: true, path: true, site: true } })
    .catch(() => null)
  if (!page) redirect(`${adminRoute}/collections/pages`)

  // Titles for relationship pickers (people, documents, pages …), from each collection's admin config.
  const titles = Object.fromEntries(req.payload.config.collections.map((c) => [c.slug, c.admin?.useAsTitle ?? 'id']))
  const user = req.user as User
  // Font slots site/fonts.ts fills (siteFont is the text font, see that file).
  // «Beskriv endringen» only when the site has it on and the server has a model (src/lib/ai-edit/usage.ts).
  const ai = aiSettings(AI).enabled && canEditContent(user) ? aiSetup() : null
  // Labels in the editor's language (Payload's choice: account page, else site/config.ts admin.language).
  const t = (nb: string) => tr(nb, req.i18n.language)
  const fontSlots: Family[] = ['text', ...('displayFont' in siteFonts ? (['display'] as const) : []), ...('accentFont' in siteFonts ? (['accent'] as const) : [])]

  return (
    <>
      {/* The page's name in the browser tab, as Payload's own document views have it. */}
      <TabTitle title={`${page.title || t('Uten tittel')} – ${t('Visuell redigering')}${req.payload.config.admin.meta?.titleSuffix ?? ''}`} />
      <VisualEditor
        id={Number(id)}
        site={String(page.site ?? DEFAULT_SITE)}
        role={String((req.user as { role?: unknown }).role ?? '')}
        locale={locale?.code ?? ''}
        config={translateEditorConfig(buildEditorConfig(pageBlocks, menuFields), t)}
        previewSrc={previewUrl('pages', page, locale?.code)}
        formHref={`${adminRoute}/collections/pages/${id}?form=1`}
        listHref={`${adminRoute}/collections/pages`}
        swatches={swatches((await getTheme(true)).colors, t)}
        titles={titles}
        userId={user.id}
        simpleMode={Boolean(user.simpleMode)}
        canStyle={canChangeAppearance(user, SINGLE_SITE)}
        baseTheme={BASE_THEME}
        fontSlots={fontSlots}
        appearanceHref={`${adminRoute}/globals/appearance`}
        ai={ai && { provider: ai.label }}
        initialSection={sectionFromQuery(searchParams?.section)}
      />
    </>
  )
}
