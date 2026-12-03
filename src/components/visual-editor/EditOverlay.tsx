'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { belongsToSite } from '@/access/siteAccess'
import { SINGLE_SITE } from '@/lib/sites'
import { boxOf } from '@/lib/visual-editor/box'
import { clearEditHintCookie, type EditLanguage } from '@/lib/visual-editor/edit-on-page'
import type { User } from '@/payload-types'

import { EditLayer, type SectionBox } from './EditLayer'

const HIDDEN = 'kit-editor-hidden'

type View = { kind: string; id: number; boxes: SectionBox[] }

/** What the page is (Shell's main) and where its marked sections are, in page coordinates. */
function readPage(): View {
  const main = document.querySelector<HTMLElement>('main[data-a-kind]')
  const kind = main?.dataset.aKind ?? ''
  const boxes = main && kind === 'page'
    ? Array.from(main.querySelectorAll<HTMLElement>('[data-vb-block]')).flatMap((m) => {
        const b = boxOf(m)
        return b ? [{ i: Number(m.dataset.vbBlock), top: b.top + window.scrollY, right: b.left + b.width + window.scrollX }] : []
      })
    : []
  return { kind, id: Number(main?.dataset.aId), boxes }
}

function storedHidden(): boolean {
  try {
    return sessionStorage.getItem(HIDDEN) === '1'
  } catch {
    return false
  }
}

/**
 * Loaded by EditOnPage only when the admin's hint cookie is there. Shows the pencils once
 * /api/users/me confirms a signed-in user of this site; a stale hint (signed out) is removed.
 */
export function EditOverlay({ site, locale, lang }: { site: string; locale: string; lang: EditLanguage }) {
  const pathname = usePathname()
  const [allowed, setAllowed] = useState(false)
  const [view, setView] = useState<View | null>(null)
  const [hidden, setHidden] = useState(storedHidden)

  useEffect(() => {
    let live = true
    fetch('/api/users/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user?: User | null } | null) => {
        const user = data?.user ?? null
        if (!user) document.cookie = clearEditHintCookie()
        if (live) setAllowed(Boolean(user) && belongsToSite(user, site, SINGLE_SITE))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [site])

  // Measure again when the page changes size (images, fonts, another page after a link).
  useEffect(() => {
    if (!allowed) return
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setView(readPage()))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(document.body)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [allowed, pathname])

  const toggle = () =>
    setHidden((h) => {
      try {
        sessionStorage.setItem(HIDDEN, h ? '0' : '1')
      } catch {}
      return !h
    })

  if (!allowed || !view) return null
  return <EditLayer {...view} locale={locale} lang={lang} hidden={hidden} onToggle={toggle} />
}
