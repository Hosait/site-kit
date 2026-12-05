'use client'
import { useId } from 'react'

import type { AppearanceDoc } from '../../visual-editor/api'
import type { DesignGuideData, DesignGuideRecord, NoteKey } from '@/lib/design-guide/types'
import type { Translate } from '@/lib/admin-i18n'
import type { Theme } from '@/lib/theme'

import s from './guide.module.css'

/** What every section of the manual gets from DesignGuide. */
export type SectionProps = {
  /** site/theme.json: what an empty field falls back to. */
  base: Theme
  /** The theme as the site draws it with the current (unsaved) draft. */
  theme: Theme
  draft: AppearanceDoc
  original: DesignGuideRecord | null
  canEdit: boolean
  /** Sets a field of the «Utseende» draft; an empty value clears it (theme.json's value applies). */
  set: (path: string[], value: unknown) => void
  notes: DesignGuideData['notes']
  setNote: (key: NoteKey, value: string) => void
  t: Translate
}

/** A draft field: what is typed here wins; empty shows the inherited value as the placeholder. */
export function TokenInput({ label, value, placeholder, onChange, disabled, hint, numeric }: { label: string; value: unknown; placeholder?: string | number; onChange: (v: string | number | null) => void; disabled?: boolean; hint?: string; numeric?: boolean }) {
  const id = useId()
  return (
    <div className={s.field}>
      <label className={s.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={s.input}
        value={value === null || value === undefined ? '' : String(value)}
        placeholder={placeholder === undefined ? undefined : String(placeholder)}
        inputMode={numeric ? 'numeric' : undefined}
        spellCheck={false}
        disabled={disabled}
        onChange={(e) => {
          const v = e.target.value.trim()
          onChange(v === '' ? null : numeric && /^\d+$/.test(v) ? Number(v) : v)
        }}
      />
      {hint && <span className={s.fieldHint}>{hint}</span>}
    </div>
  )
}

/** A choice; the first option keeps the inherited value. */
export function Choice({ label, value, options, inherited, onChange, disabled }: { label: string; value: unknown; options: { value: string; label: string }[]; inherited: string; onChange: (v: string | null) => void; disabled?: boolean }) {
  const id = useId()
  return (
    <div className={s.field}>
      <label className={s.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <select id={id} className={s.input} value={value === null || value === undefined ? '' : String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{inherited}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/** A colour: the picker and the hex code side by side. */
export function ColorInput({ label, value, current, inherited, onChange, disabled }: { label: string; value: string | null | undefined; current: string; inherited: string; onChange: (v: string | null) => void; disabled?: boolean }) {
  const id = useId()
  return (
    <div className={s.field}>
      <label className={s.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <div className={s.colorRow}>
        <input type="color" aria-label={label} value={/^#[0-9a-f]{6}$/i.test(current) ? current : '#000000'} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
        <input id={id} className={`${s.input} ${s.hex}`} value={value ?? ''} placeholder={inherited} spellCheck={false} disabled={disabled} onChange={(e) => onChange(e.target.value.trim() || null)} />
      </div>
    </div>
  )
}

/** A section's own notes in the manual (the «design-guide» global, not the theme). */
export function Notes({ label, value, onChange, disabled, placeholder }: { label: string; value: string | null | undefined; onChange: (v: string) => void; disabled?: boolean; placeholder?: string }) {
  const id = useId()
  return (
    <div className={`${s.field} ${s.notes}`}>
      <label className={s.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <textarea id={id} className={s.textarea} value={value ?? ''} placeholder={placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

/** A field of the draft by its path (null when unset). */
export function valueAt(draft: unknown, path: string[]): unknown {
  return path.reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), draft) ?? null
}
