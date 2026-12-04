'use client'

import { useId, useState, type FormEvent } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'

import { proposeAiEdit, saveAppearance, type AiChange, type AiResult, type Block } from './api'
import s from './editor.module.css'
import p from './panels.module.css'
import { useBringUp } from './Sidebar'

type Props = {
  hidden: boolean
  pageId: number
  locale: string
  /** Who gets the page text, e.g. «Claude (Anthropic)». */
  provider: string
  /** Waits until pending edits are saved, so the model sees the page on the screen. */
  settle: () => Promise<void>
  current: () => Block[]
  /** After the server saved a draft: loads it into the editor (one undo step) and reloads the preview. */
  onSaved: (what: { page: boolean; style: boolean }) => Promise<void>
  /** Puts the layout from before the suggestion back. */
  onRestore: (layout: Block[]) => void
}

const VERB: Partial<Record<AiChange['kind'], string>> = { added: 'Legges til', removed: 'Fjernes', moved: 'Flyttes' }

/**
 * «Beskriv endringen»: the editor describes a change, the server has a model propose it, checks it
 * and saves it as a draft. The panel shows every change before and after; «Angre» puts the page
 * (and the site's style) back as it was. Nothing is published here.
 */
export function AiPanel(props: Props) {
  const { t } = useAdminText()
  const root = useBringUp<HTMLDivElement>(!props.hidden)
  const fieldId = useId()
  const [request, setRequest] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ res: AiResult; before: Block[] } | null>(null)
  const [decided, setDecided] = useState<'kept' | 'undone' | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !request.trim()) return
    setBusy(true)
    setError('')
    setResult(null)
    setDecided(null)
    try {
      await props.settle()
      const before = props.current()
      const res = await proposeAiEdit(props.pageId, props.locale, request.trim())
      setResult({ res, before })
      if (res.changes.length) await props.onSaved({ page: res.pageChanged, style: Boolean(res.styleBefore) })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function undo() {
    if (!result) return
    setBusy(true)
    try {
      if (result.res.pageChanged) props.onRestore(result.before)
      if (result.res.styleBefore) {
        await saveAppearance(result.res.styleBefore)
        await props.onSaved({ page: false, style: true })
      }
      setDecided('undone')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const changes = result?.res.changes ?? []
  return (
    <div ref={root} className={p.inspector} hidden={props.hidden}>
      <h2 className={s.panelTitle}>{t('Beskriv endringen')}</h2>
      <p className={s.hint}>
        {t('Skriv hva du vil endre på siden, for eksempel «Vis tallene i bokser» eller «Gjør innledningen kortere». Forslaget lagres som utkast; ingenting publiseres før noen godkjenner det.')}
      </p>
      <form className={s.field} onSubmit={submit}>
        <label htmlFor={fieldId}>{t('Hva vil du endre?')}</label>
        <textarea id={fieldId} rows={4} maxLength={1000} value={request} disabled={busy} onChange={(e) => setRequest(e.target.value)} />
        <button type="submit" className={s.primary} disabled={busy || !request.trim()}>
          {busy && !result ? t('Lager forslag …') : t('Lag forslag')}
        </button>
      </form>
      <p className={s.hint}>{t('Teksten på siden og beskrivelsen din sendes til {provider}. Bilder og lenker til andre sider velger du selv.', { provider: props.provider })}</p>

      <div role="status" aria-live="polite">
        {error && <p className={p.aiError}>{t(error)}</p>}
        {result && (
          <section aria-label={t('Forslaget')}>
            <p>{result.res.summary}</p>
            {changes.length > 0 && (
              <ul className={p.aiChanges}>
                {changes.map((c, i) => (
                  <li key={i}>
                    <strong>{c.where}</strong>
                    {VERB[c.kind] && <span>{c.kind === 'moved' ? `${t(VERB[c.kind] ?? '')} ${c.after ?? ''}` : t(VERB[c.kind] ?? '')}</span>}
                    {c.before !== undefined && (
                      <span>
                        <span className={p.aiTag}>{t('Før')}</span> <del>{c.before}</del>
                      </span>
                    )}
                    {c.after !== undefined && c.kind !== 'moved' && (
                      <span>
                        <span className={p.aiTag}>{t('Etter')}</span> <ins>{c.after}</ins>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {changes.length > 0 && !decided && (
              <div className={p.aiActions}>
                <button type="button" className={s.primary} disabled={busy} onClick={() => setDecided('kept')}>
                  {t('Behold')}
                </button>
                <button type="button" className={s.btn} disabled={busy} onClick={undo}>
                  {t('Angre')}
                </button>
              </div>
            )}
            {decided === 'kept' && <p className={s.hint}>{t('Endringen er lagret som utkast. Publiser eller send til godkjenning når du er klar.')}</p>}
            {decided === 'undone' && <p className={s.hint}>{t('Siden er slik den var før forslaget.')}</p>}
          </section>
        )}
      </div>
    </div>
  )
}
