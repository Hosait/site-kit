import { unstable_cache } from 'next/cache'

import themeJson from '@site/theme.json'
import { mergeAppearance, type AppearanceData } from './appearance'
import { payload } from './data'
import { uploadedFontsCss } from './site-fonts'
import { validateTheme, type Theme } from './theme'

/** site/theme.json, checked when the build loads it: an invalid file stops the build, as before. */
export const BASE_THEME = validateTheme(themeJson)

async function findAppearance(draft: boolean): Promise<AppearanceData | null> {
  const p = await payload()
  // depth 1: the uploaded font files' names.
  return (await p.findGlobal({ slug: 'appearance', draft, depth: 1, overrideAccess: true }).catch(() => null)) as AppearanceData | null
}

// Publishing «Utseende for nettstedet» expires this tag (src/collections/Appearance.ts).
const findPublished = unstable_cache(() => findAppearance(false), ['appearance'], { tags: ['appearance'] })

/**
 * The site's theme: site/theme.json with «Utseende for nettstedet» on top, its latest draft in
 * preview. A merged theme the theme check refuses is never used: then theme.json alone.
 */
export async function getTheme(draft = false): Promise<Theme> {
  const theme = mergeAppearance(BASE_THEME, draft ? await findAppearance(true) : await findPublished())
  try {
    return validateTheme(theme)
  } catch (e) {
    console.warn(`«Utseende for nettstedet» is not used: ${(e as Error).message}`)
    return BASE_THEME
  }
}

/** @font-face rules for the fonts uploaded in «Utseende for nettstedet» (empty without any). */
export async function getUploadedFontsCss(draft = false): Promise<string> {
  return uploadedFontsCss((draft ? await findAppearance(true) : await findPublished())?.fonts)
}
