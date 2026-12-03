'use client'

import { useAuth, useTranslation } from '@payloadcms/ui'
import { useEffect, type ReactNode } from 'react'

import { clearEditHintCookie, editHintCookie } from '@/lib/visual-editor/edit-on-page'

/**
 * Admin provider: while someone is signed in, leaves a hint cookie (the admin language only) so the
 * live site can offer its pencils (EditOnPage); on the sign-in page, after signing out, it removes it.
 */
export function EditHint({ children }: { children?: ReactNode }) {
  const { user } = useAuth()
  const { i18n } = useTranslation()

  useEffect(() => {
    document.cookie = user ? editHintCookie(i18n.language, window.location.protocol === 'https:') : clearEditHintCookie()
  }, [user, i18n.language])

  return <>{children}</>
}
