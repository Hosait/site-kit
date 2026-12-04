import type { PayloadRequest } from 'payload'
import themeJson from '@site/theme.json'

import { belongsToSite } from '@/access/siteAccess'
import { pageBlocks } from '@/blocks/configs'
import { canChangeAppearance } from '@/collections/Appearance'
import type { Applied } from '@/lib/ai-edit/apply'
import { addableBlocks } from '@/lib/ai-edit/ops'
import { tr, type AdminLanguage } from '@/lib/admin-i18n'
import type { AppearanceData } from '@/lib/appearance'
import { SINGLE_SITE, type Locale } from '@/lib/sites'
import { validateTheme } from '@/lib/theme'
import { appearanceBody } from '@/lib/visual-editor/style'
import { buildEditorConfig, translateEditorConfig } from '@/lib/visual-editor/schema'
import type { Page, User } from '@/payload-types'

/**
 * What «Beskriv endringen» (aiEdit.ts) and the site MCP (src/collections/mcp/) share: the page as
 * the user may see it, whether they may change the site's style, and the save, always a draft with
 * the user's own access. Neither ever publishes.
 */
const cfg = buildEditorConfig(pageBlocks)
export const ADDABLE = addableBlocks(cfg)
// Block and field labels in each admin language: the model sees them, and the change list names them.
export const EDITOR_CFG: Record<AdminLanguage, typeof cfg> = { nb: cfg, en: translateEditorConfig(cfg, (nb: string) => tr(nb, 'en')) }
// site/theme.json itself, not src/lib/site-theme.ts: that loads the Payload config, which loads this file.
export const BASE_THEME = validateTheme(themeJson)

/** The page's latest draft as this user may see it, or null. */
export async function loadDraftPage(req: PayloadRequest, user: User, id: number, locale: Locale): Promise<Page | null> {
  const page = await req.payload.findByID({ collection: 'pages', id, draft: true, depth: 0, locale, overrideAccess: false, req }).catch(() => null)
  return page && belongsToSite(user, page.site, SINGLE_SITE) ? page : null
}

/** Whether the user may change the site's style, and the style now (draft) if so. */
export async function styleFor(req: PayloadRequest, user: User): Promise<{ canStyle: boolean; appearance: AppearanceData | null }> {
  const canStyle = canChangeAppearance(user, SINGLE_SITE)
  const appearance = canStyle ? appearanceBody((await req.payload.findGlobal({ slug: 'appearance', draft: true, depth: 0, overrideAccess: true, req })) as unknown as Record<string, unknown>) : null
  return { canStyle, appearance }
}

/**
 * Saves checked changes as drafts with the user's own access. `via` marks the change log row
 * («Beskriv endringen» or an AI tool with a personal key). Throws when the save is refused.
 */
export async function saveApplied(req: PayloadRequest, o: { id: number; locale: Locale; applied: Applied; via: 'ai' | 'mcp' }): Promise<{ pageChanged: boolean }> {
  const pageChanged = o.applied.changes.some((c) => c.kind !== 'style')
  if (pageChanged)
    await req.payload.update({ collection: 'pages', id: o.id, locale: o.locale, data: { layout: o.applied.layout as never }, draft: true, depth: 0, overrideAccess: false, context: { via: o.via }, req })
  if (o.applied.appearance)
    await req.payload.updateGlobal({ slug: 'appearance', data: o.applied.appearance as never, draft: true, depth: 0, overrideAccess: false, context: { via: o.via }, req })
  return { pageChanged }
}
