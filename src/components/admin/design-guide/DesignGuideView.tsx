import { Gutter } from '@payloadcms/ui'
import type { DocumentViewServerProps } from 'payload'

import { canChangeAppearance } from '@/collections/Appearance'
import { tr } from '@/lib/admin-i18n'
import type { DesignGuideData } from '@/lib/design-guide/types'
import { previewUrl } from '@/lib/preview'
import { BASE_THEME, getUploadedFontsCss } from '@/lib/site-theme'
import { SINGLE_SITE, SITE_CONFIG } from '@/lib/sites'
import type { Family } from '@/lib/theme-tokens'
import type { User } from '@/payload-types'
import * as siteFonts from '@site/fonts'

import type { AppearanceDoc } from '../../visual-editor/api'
import { TabTitle } from '../TabTitle'
import { DesignGuide } from './DesignGuide'

// The site's font classes define --font-site* on the manual, so its samples use the real fonts.
const FONT_CLASSES = Object.values(siteFonts as Record<string, { variable?: string }>).map((f) => f?.variable).filter(Boolean).join(' ')

/**
 * «Designmanual» (Utforming → Designmanual): the global's whole edit view. The live theme from
 * site/theme.json and the latest draft of «Utseende for nettstedet», with what the move measured.
 */
export async function DesignGuideView({ doc, initPageResult, i18n }: DocumentViewServerProps) {
  const { req } = initPageResult
  const user = req.user as User
  const t = (nb: string) => tr(nb, i18n.language)
  const appearance = (await req.payload.findGlobal({ slug: 'appearance', draft: true, depth: 0, overrideAccess: true }).catch(() => null)) as AppearanceDoc | null
  const fontSlots: Family[] = ['text', ...('displayFont' in siteFonts ? (['display'] as const) : []), ...('accentFont' in siteFonts ? (['accent'] as const) : [])]
  // Uploaded fonts' @font-face rules, their variables scoped to the manual instead of the site's <html>.
  const uploadedCss = (await getUploadedFontsCss(true)).replace('html[data-site]', '[data-design-guide]')
  const adminRoute = req.payload.config.routes.admin
  return (
    <Gutter>
      <TabTitle title={`${t('Designmanual')}${req.payload.config.admin.meta?.titleSuffix ?? ''}`} />
      {uploadedCss && <style dangerouslySetInnerHTML={{ __html: uploadedCss }} />}
      <div data-design-guide="" className={FONT_CLASSES}>
        <DesignGuide
          base={BASE_THEME}
          initialAppearance={appearance ?? {}}
          initialGuide={(doc ?? {}) as DesignGuideData}
          canEdit={canChangeAppearance(user, SINGLE_SITE)}
          publishers={SINGLE_SITE}
          fontSlots={fontSlots}
          siteName={SITE_CONFIG.brand.name}
          previewHref={previewUrl('pages', { path: '' })}
          appearanceHref={`${adminRoute}/globals/appearance`}
        />
      </div>
    </Gutter>
  )
}
