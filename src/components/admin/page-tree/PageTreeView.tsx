import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { canPublish } from '@/access/siteAccess'
import { loadTreePages } from '@/collections/pageTree'
import { tr } from '@/lib/admin-i18n'
import { DEFAULT_LOCALE, isLocale, SINGLE_SITE } from '@/lib/sites'
import type { User } from '@/payload-types'

import { PageTree } from './PageTree'
import s from './pageTree.module.css'

/** «Sidetre» (/admin/page-tree): the pages as the site nests them; drag or use the arrows to move one. */
export async function PageTreeView({ initPageResult, params, searchParams, viewActions }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const admin = req.payload.config.routes.admin
  if (!req.user) redirect(`${admin}/login?redirect=${encodeURIComponent(`${admin}/page-tree`)}`)
  const code = isLocale(locale?.code) ? locale.code : DEFAULT_LOCALE
  const pages = await loadTreePages(req, code)
  const t = (nb: string) => tr(nb, req.i18n.language)
  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user ?? undefined}
      viewActions={viewActions}
      visibleEntities={visibleEntities}
    >
      <Gutter className={s.page}>
        <header className={s.head}>
          <h1>{t('Sider')}</h1>
          <nav aria-label={t('Visning')} className={s.views}>
            <a href={`${admin}/collections/pages`}>{t('Liste')}</a>
            <span aria-current="page">{t('Sidetre')}</span>
          </nav>
          {permissions?.collections?.pages?.create && (
            <a className={s.create} href={`${admin}/new-page`}>
              {t('Ny side')}
            </a>
          )}
        </header>
        <PageTree pages={pages} canMove={canPublish(req.user as User)} adminRoute={admin} locale={code} showSite={!SINGLE_SITE} />
      </Gutter>
    </DefaultTemplate>
  )
}
