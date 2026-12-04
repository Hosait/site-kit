'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'

import s from './newPage.module.css'

type Template = { id: number; name: string; site?: string | null }

/** The title (and the site and a page template, where there is a choice); then the page opens in the visual editor. */
export function NewPageForm(props: {
  apiRoute: string
  adminRoute: string
  locale: string
  sites: { value: string; label: string }[]
  defaultSite: string
  templates: Template[]
}) {
  const { t } = useAdminText()
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [site, setSite] = useState(props.defaultSite)
  const [template, setTemplate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const templates = props.templates.filter((tpl) => !tpl.site || tpl.site === site)

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    setError(null)
    const res = await fetch(`${props.apiRoute}/pages?locale=${props.locale}&draft=true&depth=0`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: title.trim(), site, _status: 'draft', ...(template ? { template: Number(template) } : {}) }),
    }).catch(() => null)
    const body = (await res?.json().catch(() => null)) as { doc?: { id: number }; errors?: { message?: string }[] } | null
    if (res?.ok && body?.doc) {
      router.push(`${props.adminRoute}/visual/pages/${body.doc.id}`)
      return
    }
    setBusy(false)
    setError(body?.errors?.[0]?.message || t('Kunne ikke lage siden.'))
  }

  return (
    <form className={s.form} onSubmit={create}>
      <label htmlFor="new-page-title">{t('Tittel')}</label>
      <input id="new-page-title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus autoComplete="off" />
      {props.sites.length > 1 && (
        <>
          <label htmlFor="new-page-site">{t('Nettsted')}</label>
          <select id="new-page-site" value={site} onChange={(e) => (setSite(e.target.value), setTemplate(''))}>
            {props.sites.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </>
      )}
      {templates.length > 0 && (
        <>
          <label htmlFor="new-page-template">{t('Start fra sidemal')}</label>
          <select id="new-page-template" value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="">{t('Ingen, en tom side')}</option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        </>
      )}
      <p className={s.hint}>{t('Siden lagres som utkast og åpnes i visuell redigering, der du legger til seksjoner.')}</p>
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      <div className={s.actions}>
        <button type="submit" className={s.primary} disabled={busy || !title.trim()}>
          {busy ? t('Lager siden …') : t('Lag siden')}
        </button>
        <a href={`${props.adminRoute}/collections/pages`}>{t('Avbryt')}</a>
      </div>
    </form>
  )
}
