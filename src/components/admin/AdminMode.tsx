'use client'

import { toast, useAuth, useConfig } from '@payloadcms/ui'
import { useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'

/**
 * «Enkel» in the top bar: fewer choices in the whole admin (system entries in the sidebar, advanced
 * fields in the forms, fewer settings in the visual editor). The same setting as «Enkel» / «Avansert»
 * in the visual editor and «Enkel modus» on the account page.
 */
export function AdminMode({ advancedOnly, place = 'header' }: { advancedOnly: string[]; place?: 'header' | 'menu' }) {
  const { t } = useAdminText()
  const { config } = useConfig()
  const { user } = useAuth<{ id: number | string; simpleMode?: boolean | null }>()
  const [busy, setBusy] = useState(false)
  if (!user) return null
  const simple = Boolean(user.simpleMode)

  const toggle = async () => {
    setBusy(true)
    const res = await fetch(`${config.routes.api}/users/${user.id}?depth=0`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ simpleMode: !simple }),
    }).catch(() => null)
    if (!res?.ok) {
      setBusy(false)
      toast.error(t('Kunne ikke bytte visning.'))
      return
    }
    // A system entry «Enkel» hides is not found there: leave it for the dashboard.
    const here = window.location.pathname.match(/\/(?:collections|globals)\/([^/]+)/)?.[1]
    if (!simple && here && advancedOnly.includes(here)) window.location.assign(config.routes.admin)
    else window.location.reload()
  }

  return (
    <button
      type="button"
      role="switch"
      className={`admin-action admin-action--${place}`}
      aria-checked={simple}
      disabled={busy}
      onClick={() => void toggle()}
      title={t('Færre valg i administrasjonen')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.5rem',
        minHeight: 44,
        minWidth: 44,
        padding: '0 0.75rem',
        background: 'none',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: 'var(--style-radius-s)',
        color: 'var(--theme-text)',
        font: 'inherit',
        cursor: busy ? 'progress' : 'pointer',
      }}
    >
      <span
        aria-hidden
        style={{
          position: 'relative',
          width: 28,
          height: 16,
          borderRadius: 8,
          background: simple ? 'var(--theme-success-500)' : 'var(--theme-elevation-250)',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: simple ? 14 : 2,
            width: 12,
            height: 12,
            borderRadius: '50%',
            background: 'var(--theme-elevation-0)',
          }}
        />
      </span>
      {t('Enkel')}
    </button>
  )
}
