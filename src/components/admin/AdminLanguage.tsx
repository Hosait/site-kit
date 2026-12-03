'use client'

import { useTranslation } from '@payloadcms/ui'

import { useAdminText } from '@/lib/admin-i18n/client'

const NAMES = { nb: 'Norsk', en: 'English' } as const

/** Payload's own top-bar menu for the content language (its «Innholdsspråk»). */
const HIDE_CONTENT_LANGUAGE = '.app-header__localizer,.app-header__localizer-spacing{display:none}'

/**
 * The admin language in one click from the top bar: the same setting as «Språk» on the account
 * page. A site with one content language gets no content-language menu, since it offers nothing.
 */
export function AdminLanguage({ oneContentLanguage = false }: { oneContentLanguage?: boolean }) {
  const { i18n, switchLanguage } = useTranslation()
  const { t } = useAdminText()
  const other = i18n.language === 'en' ? 'nb' : 'en'
  return (
    <>
      {oneContentLanguage ? <style>{HIDE_CONTENT_LANGUAGE}</style> : null}
      <button
        type="button"
        aria-label={t('Bytt språket i administrasjonen til {language}', { language: NAMES[other] })}
        onClick={() => void switchLanguage?.(other)}
        style={{
          minHeight: 44,
          minWidth: 44,
          padding: '0 0.75rem',
          background: 'none',
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: 'var(--style-radius-s)',
          color: 'var(--theme-text)',
          font: 'inherit',
          cursor: 'pointer',
        }}
      >
        <span lang={other === 'nb' ? 'no' : 'en'}>{NAMES[other]}</span>
      </button>
    </>
  )
}
