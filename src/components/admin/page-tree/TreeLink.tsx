'use client'
import { useConfig } from '@payloadcms/ui'

import { useAdminText } from '@/lib/admin-i18n/client'

import s from './pageTree.module.css'

/** Above the pages list: the way to the tree (/admin/page-tree). */
export function TreeLink() {
  const { config } = useConfig()
  const { t } = useAdminText()
  return (
    <nav aria-label={t('Visning')} className={s.views}>
      <span aria-current="page">{t('Liste')}</span>
      <a href={`${config.routes.admin}/page-tree`}>{t('Sidetre')}</a>
    </nav>
  )
}
