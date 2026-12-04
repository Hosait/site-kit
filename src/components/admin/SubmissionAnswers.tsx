'use client'

import { useConfig, useFormFields, useLocale } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'

type FormField = { blockType?: string; name?: string; label?: string }

const list = { display: 'grid', gap: '0.75rem', margin: 0 } as const
const term = { fontWeight: 600 } as const
const answer = { margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as const

/**
 * A form submission's answers as «label: answer», to read, in place of the form builder's editable
 * list of field names and values (`submissionData`). The labels come from the form itself.
 */
export function SubmissionAnswers({ field }: { field?: { label?: unknown } }) {
  const { t, label } = useAdminText()
  const { config } = useConfig()
  const { code: contentLocale } = useLocale()
  const fields = useFormFields(([f]) => f)
  const formId = fields.form?.value
  // The labels in the language the form was sent in, else the admin's content language.
  const sentIn = fields.locale?.value
  const locale = typeof sentIn === 'string' && sentIn ? sentIn : contentLocale
  const [formFields, setFormFields] = useState<FormField[]>([])

  useEffect(() => {
    if (typeof formId !== 'number' && typeof formId !== 'string') return
    const query = `?depth=0&locale=${encodeURIComponent(locale)}`
    let live = true
    fetch(`${config.serverURL}${config.routes.api}/forms/${encodeURIComponent(String(formId))}${query}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((doc: { fields?: FormField[] } | null) => live && setFormFields(doc?.fields ?? []))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [config.serverURL, config.routes.api, formId, locale])

  const rows: { name: string; value: string }[] = []
  for (const [path, state] of Object.entries(fields)) {
    const m = /^submissionData\.(\d+)\.(field|value)$/.exec(path)
    if (!m) continue
    const row = (rows[Number(m[1])] ??= { name: '', value: '' })
    row[m[2] === 'field' ? 'name' : 'value'] = state?.value == null ? '' : String(state.value)
  }

  const shown = (name: string, value: string) => {
    const def = formFields.find((f) => f.name === name)
    if (def?.blockType === 'checkbox' && (value === 'true' || value === 'false')) return value === 'true' ? t('Ja') : t('Nei')
    return value || '–'
  }

  return (
    <div className="field-type">
      <h3>{label(field?.label) || t('Svar')}</h3>
      <dl style={list}>
        {rows.filter(Boolean).map((row, i) => (
          <div key={i}>
            <dt style={term}>{formFields.find((f) => f.name === row.name)?.label || row.name}</dt>
            <dd style={answer}>{shown(row.name, row.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
