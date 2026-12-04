'use client'
import { useEffect, useRef, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { normalizeForSave, type EdField } from '@/lib/visual-editor/schema'
import { AddToRelease } from '@/components/admin/releases/AddToRelease'

import { FieldsForm, type FieldsCtx } from './Fields'
import s from './editor.module.css'
import p from './panels.module.css'

type Doc = Record<string, unknown>
type Settings = Doc & { id: number; _status?: string | null }
type State = 'loading' | 'missing' | 'idle' | 'dirty' | 'saving' | 'saved' | 'publishing' | 'published' | 'submitting' | 'submitted' | 'error'
const STATUS_TEXT: Record<State, string> = {
  loading: 'Henter menyen …',
  missing: 'Nettstedet har ingen innstillinger ennå.',
  idle: '',
  dirty: 'Endringer ikke lagret ennå',
  saving: 'Lagrer utkast …',
  saved: 'Utkast lagret',
  publishing: 'Publiserer …',
  published: 'Menyen er publisert',
  submitting: 'Sender til godkjenning …',
  submitted: 'Menyen er sendt til godkjenning',
  error: 'Noe gikk galt',
}

/**
 * «Meny» in the visual editor: the site menu (site-settings «Hovedmeny») edited beside the page.
 * Changes are saved as a draft of the settings, which the preview shows; visitors see them once
 * the menu is published. The same fields as the settings form, so the form stays the full editor.
 * Those who may not publish send the menu for approval instead, like a page.
 */
export function MenuPanel({ fields, site, ctx, adminRoute, canPublish, onSaved }: { fields: EdField[]; site: string; ctx: FieldsCtx; adminRoute: string; canPublish: boolean; onSaved: () => void }) {
  const { t } = useAdminText()
  const [doc, setDoc] = useState<Settings | null>(null)
  const [state, setState] = useState<State>('loading')
  const [error, setError] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef<Settings | null>(null)
  const query = `locale=${encodeURIComponent(ctx.locale)}&depth=0`

  useEffect(() => {
    let live = true
    const find = (draft: boolean) =>
      fetch(`/api/site-settings?where[site][equals]=${encodeURIComponent(site)}&draft=${draft}&limit=1&${query}`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((body: { docs: Settings[] }) => body.docs[0] ?? null)
    // Settings saved before they had drafts have no versions yet: then the live document is the one.
    find(true)
      .then(async (found) => found ?? (await find(false)))
      .then((found) => {
        if (!live) return
        latest.current = found
        setDoc(latest.current)
        setState(found ? 'idle' : 'missing')
      })
      .catch(() => live && setState('error'))
    return () => {
      live = false
      clearTimeout(timer.current)
    }
  }, [site, query])

  async function save(publish: boolean): Promise<boolean> {
    const current = latest.current
    if (!current) return false
    clearTimeout(timer.current)
    setError('')
    setState(publish ? 'publishing' : 'saving')
    // Only the menu's own fields, with pages picked in the editor saved as ids.
    const data = normalizeForSave(Object.fromEntries(fields.map((f) => [f.name, current[f.name]])), fields, ctx.config)
    const res = await fetch(`/api/site-settings/${current.id}?${publish ? '' : 'draft=true&autosave=true&'}${query}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(publish ? { ...data, _status: 'published' } : data),
    }).catch(() => null)
    setState(res?.ok ? (publish ? 'published' : 'saved') : 'error')
    if (res?.ok) onSaved()
    return Boolean(res?.ok)
  }

  /** The draft first, so what is sent is what the reviewer sees; then the workflow step (src/collections/editorial/endpoint.ts). */
  async function submit() {
    const current = latest.current
    if (!current || !(await save(false))) return
    setState('submitting')
    const res = await fetch(`/api/site-settings/${current.id}/workflow`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submit' }),
    }).catch(() => null)
    const body = (await res?.json().catch(() => null)) as { error?: string } | null
    setState(res?.ok ? 'submitted' : 'error')
    if (!res?.ok && body?.error) setError(t(body.error))
  }

  return (
    <div className={p.inspector}>
      <p className={s.hint}>
        {canPublish
          ? t('Menyen vises på alle sider. Endringer lagres som utkast; besøkende ser dem når du publiserer menyen.')
          : t('Menyen vises på alle sider. Endringer lagres som utkast; send dem til godkjenning, så publiserer en utgiver dem.')}
      </p>
      {doc && (
        <FieldsForm
          fields={fields}
          value={doc}
          onChange={(next) => {
            latest.current = next as Settings
            setDoc(latest.current)
            setState('dirty')
            clearTimeout(timer.current)
            timer.current = setTimeout(() => void save(false), 800)
          }}
          ctx={ctx}
        />
      )}
      <p role="status" className={s.hint}>
        {error || t(STATUS_TEXT[state])}
      </p>
      {doc && (
        <div className={p.menuActions}>
          <button type="button" className={s.primary} disabled={['saving', 'publishing', 'submitting'].includes(state)} onClick={() => void (canPublish ? save(true) : submit())}>
            {canPublish ? t('Publiser menyen') : t('Send til godkjenning')}
          </button>
          <a className={s.btn} href={`${adminRoute}/collections/site-settings/${doc.id}`}>
            {t('Alle innstillinger')}
          </a>
          <AddToRelease relationTo="site-settings" id={doc.id} title={t('Meny og innstillinger')} />
        </div>
      )}
    </div>
  )
}
