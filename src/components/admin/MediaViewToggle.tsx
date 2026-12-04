'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'

import styles from './media-grid.module.css'

type View = 'grid' | 'list'
const KEY = 'media-view'
const CHANGED = 'media-view-change'

// The editor's last choice in this browser; the server renders the grid.
const readView = (): View => (window.localStorage.getItem(KEY) === 'list' ? 'list' : 'grid')
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGED, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGED, onChange)
    window.removeEventListener('storage', onChange)
  }
}

/**
 * Above the media list: show the pictures as a grid (the default) or as Payload's table. The grid is
 * the same table laid out as cards, so search, filters, paging, selection and links stay Payload's.
 */
export function MediaViewToggle() {
  const { t } = useAdminText()
  const ref = useRef<HTMLDivElement>(null)
  const view = useSyncExternalStore(subscribe, readView, (): View => 'grid')

  useEffect(() => {
    const list = ref.current?.closest('.collection-list')
    if (!list) return
    list.classList.toggle(styles.grid, view === 'grid')
    return () => list.classList.remove(styles.grid)
  }, [view])

  const choose = (next: View) => {
    window.localStorage.setItem(KEY, next)
    window.dispatchEvent(new Event(CHANGED))
  }

  return (
    <div ref={ref} className={styles.toggle} role="group" aria-label={t('Visning')}>
      <button type="button" aria-pressed={view === 'grid'} onClick={() => choose('grid')}>
        {t('Rutenett')}
      </button>
      <button type="button" aria-pressed={view === 'list'} onClick={() => choose('list')}>
        {t('Liste')}
      </button>
    </div>
  )
}
