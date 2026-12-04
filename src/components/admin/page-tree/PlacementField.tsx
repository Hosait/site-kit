'use client'

import { useConfig, useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'

import s from './pageTree.module.css'

/**
 * In the page form, for those who place pages in «Sidetre»: where the page is (the home page, at the
 * top, or under another page) and a link to the tree, instead of the parent, order and home fields.
 */
export function PlacementField() {
  const { t } = useAdminText()
  const { config } = useConfig()
  const isHome = useFormFields(([fields]) => Boolean(fields.isHome?.value))
  const parent = useFormFields(([fields]) => {
    const v = fields.parent?.value as number | { id?: number } | null | undefined
    return typeof v === 'object' ? (v?.id ?? null) : (v ?? null)
  })
  const [parentTitle, setParentTitle] = useState<string | null>(null)

  useEffect(() => {
    if (isHome || parent === null) return
    let live = true
    fetch(`${config.routes.api}/pages/${parent}?depth=0&draft=true&select[title]=true`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((doc: { title?: string } | null) => live && setParentTitle(doc?.title || t('Uten tittel')))
      .catch(() => live && setParentTitle(t('Uten tittel')))
    return () => {
      live = false
    }
  }, [isHome, parent, config.routes.api, t])

  const where = isHome
    ? t('Forsiden')
    : parent === null
      ? t('Øverst, rett under forsiden')
      : t('Under «{parent}»', { parent: parentTitle ?? '…' })

  return (
    <div className={s.placement}>
      <span className={s.placementLabel}>{t('Plassering')}</span>
      <p>{where}</p>
      <a href={`${config.routes.admin}/page-tree`}>{t('Flytt i sidetreet')}</a>
    </div>
  )
}
