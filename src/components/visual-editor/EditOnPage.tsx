'use client'

import { useEffect, useState, type ComponentType } from 'react'

import { readEditHint, type EditLanguage } from '@/lib/visual-editor/edit-on-page'

type OverlayProps = { site: string; locale: string; lang: EditLanguage }

/**
 * Editing while browsing. Visitors get only this check: without the admin's hint cookie nothing
 * loads and no request is made. With it, the overlay (pencils on each section) loads on its own.
 * Not inside a frame: the visual editor and live preview show the page in one.
 */
export function EditOnPage({ site, locale }: { site: string; locale: string }) {
  const [view, setView] = useState<{ Overlay: ComponentType<OverlayProps>; lang: EditLanguage } | null>(null)

  useEffect(() => {
    if (window.self !== window.top) return
    const lang = readEditHint(document.cookie)
    if (!lang) return
    import('./EditOverlay').then((m) => setView({ Overlay: m.EditOverlay, lang })).catch(() => {})
  }, [])

  return view ? <view.Overlay site={site} locale={locale} lang={view.lang} /> : null
}
