'use client'
import { useAuth, useDocumentInfo, useFormFields, useFormModified } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import type { ItemState } from '@/collections/releases/publish'
import { useAdminText } from '@/lib/admin-i18n/client'
import { rolesThatPublish } from '@/lib/editorial/roles'

import s from './releases.module.css'

/**
 * In a release's sidebar: what it holds, which of it has unpublished changes, and «Publiser
 * utgivelsen nå» for those who may publish. Publishing is all or nothing; the result is written to
 * the release («Siste resultat»), so the page is reloaded to show it.
 */
export function ReleasePanel() {
  const { id, savedDocumentData } = useDocumentInfo()
  const { user } = useAuth()
  const { t } = useAdminText()
  const modified = useFormModified()
  const status = useFormFields(([fields]) => fields.status?.value)
  const [items, setItems] = useState<ItemState[] | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const saved = String(savedDocumentData?.updatedAt ?? '')

  useEffect(() => {
    if (!id) return
    let live = true
    fetch(`/api/releases/${id}/items`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { items?: ItemState[] } | null) => live && setItems(body?.items ?? []))
      .catch(() => live && setItems([]))
    return () => {
      live = false
    }
  }, [id, saved])

  if (!id) return <p className={s.hint}>{t('Lagre utgivelsen først, så kan du publisere den.')}</p>

  async function publish() {
    setBusy(true)
    setNote(t('Publiserer …'))
    const res = await fetch(`/api/releases/${id}/publish`, { method: 'POST', credentials: 'include' }).catch(() => null)
    const body = (await res?.json().catch(() => null)) as { message?: string; errors?: { message?: string }[] } | null
    setNote(body?.message ?? body?.errors?.[0]?.message ?? t('Noe gikk galt'))
    setBusy(false)
    if (res?.ok) window.location.reload()
  }

  const pending = items?.filter((i) => i.pending && !i.missing).length ?? 0
  const mayPublish = rolesThatPublish((user as { role?: string } | null)?.role) && status !== 'published'
  return (
    <section className={s.panel} aria-label={t('Innhold i utgivelsen')}>
      <h3 className={s.heading}>{t('Innhold i utgivelsen')}</h3>
      {items === null && <p className={s.hint}>{t('Henter …')}</p>}
      {items?.length === 0 && <p className={s.hint}>{t('Ingenting ennå. Velg sider, meny og annet under «Innhold», eller bruk «Legg i utgivelse» i den visuelle editoren.')}</p>}
      {items && items.length > 0 && (
        <ul className={s.items}>
          {items.map((i) => (
            <li key={`${i.relationTo}:${i.id}`}>
              <a href={i.href}>{i.title}</a>
              <span className={s.badge} data-state={i.missing ? 'missing' : i.pending ? 'pending' : 'done'}>
                {i.missing ? t('Finnes ikke') : i.pending ? t('Upubliserte endringer') : t('Ingen endringer')}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className={s.hint}>{t('Forhåndsvisningen viser alle utkast, også de som ikke er med i utgivelsen.')}</p>
      {mayPublish && (
        <button type="button" className={s.publish} disabled={busy || modified || pending === 0} onClick={() => void publish()}>
          {t('Publiser utgivelsen nå')}
        </button>
      )}
      {mayPublish && modified && <p className={s.hint}>{t('Lagre endringene først.')}</p>}
      <p role="status" className={s.note}>
        {note}
      </p>
    </section>
  )
}
