'use client'

import { useDocumentInfo } from '@payloadcms/ui'

import { useAdminText } from '@/lib/admin-i18n/client'

/**
 * Top of «Utseende for nettstedet» (src/collections/Appearance.ts). Those who may change the look
 * are told what saving does; the others are told why the form is read-only and whom to ask.
 * `publishers`: one site, where publishers may change it too; with several sites only admins may.
 */
export function AppearanceNote({ publishers }: { publishers?: boolean }) {
  const { t } = useAdminText()
  const { docPermissions } = useDocumentInfo()
  const canChange = Boolean(docPermissions?.update)
  const text = canChange
    ? t('Lagre gir et utkast du kan forhåndsvise; publisering krever at all tekst er lett å lese (kontrast 4,5:1).')
    : publishers
      ? t('Rollen din kan se utseendet, men ikke endre det, fordi det gjelder hele nettstedet. Be en utgiver eller en administrator om endringer.')
      : t('Rollen din kan se utseendet, men ikke endre det, fordi det gjelder alle nettstedene. Be en administrator om endringer.')
  return (
    <p
      role="note"
      style={{
        margin: '0 0 calc(var(--base) * 1)',
        padding: 'calc(var(--base) * 0.6) calc(var(--base) * 0.8)',
        borderLeft: `4px solid ${canChange ? 'var(--theme-elevation-400)' : 'var(--theme-warning-500)'}`,
        background: 'var(--theme-elevation-50)',
        color: 'var(--theme-text)',
      }}
    >
      {text}
    </p>
  )
}
