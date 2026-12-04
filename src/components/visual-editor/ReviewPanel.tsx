'use client'

import { useId, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { ACTION_LABELS, availableActions, stateOf, WORKFLOW_LABELS, type WorkflowState } from '@/lib/editorial/workflow'

import { reviewPage } from './api'
import s from './editor.module.css'

/**
 * For those who review but do not edit: the page's approval here, beside the page they read, instead
 * of in the form. The server decides what is allowed (src/collections/editorial/endpoint.ts).
 */
export function ReviewPanel({ id, workflow, canReview, onChange }: { id: number; workflow: WorkflowState; canReview: boolean; onChange: (state: WorkflowState) => void }) {
  const { t } = useAdminText()
  const noteId = useId()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const actions = availableActions(workflow, { edit: false, review: canReview }).filter((a) => a === 'approve' || a === 'request-changes')

  const act = async (action: 'approve' | 'request-changes') => {
    setBusy(true)
    setError('')
    try {
      const res = await reviewPage(id, action, note)
      onChange(stateOf(res.workflow))
      setNote('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={s.panel} aria-label={t('Godkjenning')}>
      <p className={s.hint}>{t('Du kan se siden, kommentere den og godkjenne den her, men rollen din kan ikke endre den.')}</p>
      <h2 className={s.panelTitle}>{t('Godkjenning')}</h2>
      <p className={s.hint}>
        {t('Status:')} <strong>{t(WORKFLOW_LABELS[workflow])}</strong>
      </p>
      {actions.length > 0 ? (
        <div className={s.field}>
          <label htmlFor={noteId}>{t('Melding (valgfritt)')}</label>
          <textarea id={noteId} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
          <div className={s.reviewActions}>
            {actions.map((a, i) => (
              <button key={a} type="button" className={i === 0 ? s.primary : s.btn} disabled={busy} onClick={() => void act(a as 'approve' | 'request-changes')}>
                {t(ACTION_LABELS[a])}
              </button>
            ))}
          </div>
        </div>
      ) : (
        workflow === 'draft' && <p className={s.hint}>{t('Siden er ikke sendt til godkjenning ennå.')}</p>
      )}
      {error && (
        <p className={s.hint} role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
