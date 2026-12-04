import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { belongsToSite, canEditContent } from '@/access/siteAccess'
import { tr } from '@/lib/admin-i18n'
import { DEFAULT_LOCALE, DEFAULT_SITE, isLocale, SINGLE_SITE, SITE_OPTIONS } from '@/lib/sites'
import type { User } from '@/payload-types'

import { NewPageForm } from './NewPageForm'
import s from './newPage.module.css'

/**
 * «Ny side» (/admin/new-page): the title first, then the page is created and opens in the visual editor.
 * Payload's own create view saves an empty draft the moment it opens (pages autosave), so leaving it
 * left «Uten tittel» pages behind; src/proxy.ts sends /admin/collections/pages/create here.
 */
export async function NewPageView({ initPageResult, params, searchParams, viewActions }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const admin = req.payload.config.routes.admin
  if (!req.user) redirect(`${admin}/login?redirect=${encodeURIComponent(`${admin}/new-page`)}`)
  const user = req.user as User
  const t = (nb: string) => tr(nb, req.i18n.language)
  const allowed = canEditContent(user) && Boolean(permissions?.collections?.pages?.create)
  const sites = SITE_OPTIONS.filter((o) => belongsToSite(user, o.value, SINGLE_SITE))
  const { docs } = allowed
    ? await req.payload.find({ collection: 'pageTemplates', depth: 0, limit: 200, sort: 'name', select: { name: true, site: true }, overrideAccess: false, req })
    : { docs: [] }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      viewActions={viewActions}
      visibleEntities={visibleEntities}
    >
      <Gutter className={s.page}>
        <h1>{t('Ny side')}</h1>
        {allowed && sites.length ? (
          <NewPageForm
            apiRoute={req.payload.config.routes.api}
            adminRoute={admin}
            locale={isLocale(locale?.code) ? locale.code : DEFAULT_LOCALE}
            sites={SINGLE_SITE ? [] : sites.map((o) => ({ value: o.value, label: o.label }))}
            defaultSite={sites.some((o) => o.value === DEFAULT_SITE) ? DEFAULT_SITE : sites[0].value}
            templates={docs.map((d) => ({ id: d.id, name: d.name, site: d.site }))}
          />
        ) : (
          <p>{t('Rollen din kan ikke lage sider. Du kan se sidene, kommentere dem og godkjenne dem.')}</p>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}
