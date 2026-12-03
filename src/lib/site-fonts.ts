/**
 * Font files uploaded in the admin (the «Skriftfiler» collection, src/collections/SiteFonts.ts) and
 * picked per slot in «Utseende for nettstedet». An upload takes over its slot from site/fonts.ts.
 * The files are served by the site itself, so nothing loads from another site.
 */
import { checkFontFile } from './theme'
import { FAMILIES, type Family } from './theme-tokens'
import { msg } from '@/lib/admin-i18n'

type Maybe<T> = T | null | undefined

/** One file in a slot, as the global stores it (the upload populated, or an id, or null if deleted). */
export type FontFileEntry = { file?: Maybe<number | { filename?: Maybe<string> }>; weight?: Maybe<string>; style?: Maybe<string> }
export type UploadedFonts = Maybe<Partial<Record<Family, Maybe<FontFileEntry[]>>>>

/** Why an upload is refused, as msg() texts for the admin. Same rules as public/brand/fonts/. */
export function fontUploadProblems(bytes: Buffer, filename: string): string[] {
  const ext = (filename.split('.').pop() ?? '').toLowerCase()
  if (ext !== 'woff2' && ext !== 'woff') return [msg('Bare woff2- eller woff-filer kan lastes opp (ikke .{ext}).', { ext })]
  return checkFontFile(bytes, ext).map((p) => (/larger/.test(p) ? msg('Filen er større enn 1 MB.') : msg('Filen er ikke en ekte {ext}-fil.', { ext })))
}

// Payload's own names after upload; anything else stays out of the CSS.
const FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}\.(woff2|woff)$/
export const FONT_WEIGHT = /^[1-9]00( [1-9]00)?$/
const STYLES = ['normal', 'italic']
const SLOT_VAR: Record<Family, string> = { text: '--font-site', display: '--font-site-display', accent: '--font-site-accent' }

/** @font-face rules for the uploaded files, and the slot variables pointing at them. */
export function uploadedFontsCss(fonts: UploadedFonts): string {
  const faces: string[] = []
  const vars: string[] = []
  for (const slot of FAMILIES) {
    const family = `site-upload-${slot}`
    const before = faces.length
    for (const entry of fonts?.[slot] ?? []) {
      const filename = typeof entry?.file === 'object' ? entry.file?.filename : null
      if (!filename || !FILENAME.test(filename) || filename.includes('..')) continue
      if (!FONT_WEIGHT.test(entry.weight ?? '') || !STYLES.includes(entry.style ?? '')) continue
      const format = filename.endsWith('.woff2') ? 'woff2' : 'woff'
      faces.push(
        `@font-face{font-family:"${family}";src:url("/api/site-fonts/file/${encodeURIComponent(filename)}") format("${format}");` +
          `font-weight:${entry.weight};font-style:${entry.style};font-display:swap}`,
      )
    }
    if (faces.length > before) vars.push(`${SLOT_VAR[slot]}:"${family}";`)
  }
  return faces.length ? `${faces.join('')}html[data-site]{${vars.join('')}}` : ''
}
