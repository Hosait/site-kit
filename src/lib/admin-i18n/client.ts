'use client'

import { getTranslation } from '@payloadcms/translations'
import { useTranslation } from '@payloadcms/ui'
import { useMemo } from 'react'

import { tr, type Vars } from './index'

/**
 * Admin text in the editor's language (Payload's own choice: account page, else the site's default).
 * `t` takes the Norwegian text; `label` resolves a Payload label (string, { nb, en } or function).
 */
export function useAdminText() {
  const { i18n } = useTranslation()
  return useMemo(() => ({
    language: i18n.language,
    t: (nb: string, vars?: Vars) => tr(nb, i18n.language, vars),
    label: (value: unknown, fallback = ''): string =>
      typeof value === 'string' ? tr(value, i18n.language) : value ? getTranslation(value as Record<string, string>, i18n) || fallback : fallback,
  }), [i18n])
}
