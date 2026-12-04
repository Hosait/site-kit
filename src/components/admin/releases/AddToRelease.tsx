'use client'
import { useCallback, useEffect, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { hasItem, withItem, type ReleaseCollection, type ReleaseItem } from '@/lib/releases'

import s from './releases.module.css'

type Release = { id: number; title: string; items?: ReleaseItem[] | null; status?: string | null }

/**
 * «Legg i utgivelse»: puts this document (a page in the visual editor, the menu in «Meny») in an open
 * or planned release, or in a new one named after it. Once it is in one, a link to that release.
 * The server decides who may change a release (src/collections/Releases.ts); a refusal shows here.
 */
export function AddToRelease({ relationTo, id, title }: { relationTo: ReleaseCollection; id: number; title: string }) {
  const { t } = useAdminText()
  const [releases, setReleases] = useState<Release[] | null>(null)
  const [note, setNote] = useState('')
  const item: ReleaseItem = { relationTo, value: id }

  const load = useCallback(async () => {
    const q = new URLSearchParams({ 'where[status][in]': 'open,scheduled', depth: '0', limit: '50', sort: '-updatedAt' })
    const body = await fetch(`/api/releases?${q}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    setReleases(body?.docs ?? [])
  }, [])

  useEffect(() => {
    const first = setTimeout(load, 0)
    return () => clearTimeout(first)
  }, [load])

  async function add(choice: string) {
    const existing = releases?.find((r) => String(r.id) === choice)
    const res = existing
      ? await fetch(`/api/releases/${existing.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: withItem(existing.items, item) }) })
      : await fetch('/api/releases', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: t('Utgivelse: {name}', { name: title || t('Uten tittel') }), items: [item] }) })
    const body = (await res.json().catch(() => null)) as { errors?: { message?: string }[] } | null
    setNote(res.ok ? '' : (body?.errors?.[0]?.message ?? t('Kunne ikke legge den i utgivelsen.')))
    await load()
  }

  if (!releases) return null
  const holder = releases.find((r) => hasItem(r.items, item))
  return (
    <span className={s.add}>
      {holder ? (
        <a href={`/admin/collections/releases/${holder.id}`}>{t('I utgivelsen «{name}»', { name: holder.title })}</a>
      ) : (
        <select aria-label={t('Legg i utgivelse')} value="" onChange={(e) => void add(e.target.value)}>
          <option value="">{t('Legg i utgivelse …')}</option>
          {releases.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
          <option value="new">{t('Ny utgivelse')}</option>
        </select>
      )}
      {note && <span role="alert">{note}</span>}
    </span>
  )
}
