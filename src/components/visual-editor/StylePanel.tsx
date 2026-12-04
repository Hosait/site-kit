'use client'
import { useEffect, useId, useRef, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { appearanceProblems, COLOR_LABELS, HEADER_LABELS, mergeAppearance } from '@/lib/appearance'
import { COLOR_VARS, type ColorKey, type Theme } from '@/lib/theme'
import { HEADER_LAYOUTS, type Family } from '@/lib/theme-tokens'
import { setAt } from '@/lib/visual-editor/schema'
import { appearanceBody, BUTTON_SHAPES, familyOf, FONT_ROLES, SLOT_SHORT, slotsWithFont, withFamily, type FontRole } from '@/lib/visual-editor/style'

import { loadAppearance, saveAppearance, type AppearanceDoc } from './api'
import s from './editor.module.css'
import p from './panels.module.css'
import { useBringUp } from './Sidebar'

type Props = {
  /** site/theme.json, checked: what an empty field falls back to. */
  base: Theme
  /** Font slots site/fonts.ts fills. */
  fontSlots: Family[]
  /** «Utseende for nettstedet» in the admin, with every choice. */
  appearanceHref: string
  /** A draft or publish was saved: the preview reloads. */
  onSaved: () => void
  /** Shown (the panel stays mounted while hidden): on a phone it then scrolls into view. */
  open: boolean
}

type Status = 'loading' | 'idle' | 'dirty' | 'saving' | 'saved' | 'publishing' | 'published' | 'error'
const STATUS_TEXT: Record<Status, string> = {
  loading: 'Henter stilen …',
  idle: '',
  dirty: 'Endringer ikke lagret ennå',
  saving: 'Lagrer utkast …',
  saved: 'Utkast lagret',
  publishing: 'Publiserer stilen …',
  published: 'Stilen er publisert',
  error: 'Noe gikk galt',
}

/**
 * «Stil»: the site's look in a few choices, for every page at once. Changes are saved as a draft of
 * «Utseende for nettstedet» and shown in the preview; visitors see them once the style is published.
 */
export function StylePanel({ base, fontSlots, appearanceHref, onSaved, open }: Props) {
  const [draft, setDraft] = useState<AppearanceDoc | null>(null)
  const [edits, setEdits] = useState(0)
  const [unpublished, setUnpublished] = useState(false)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState('')
  const idBase = useId()
  const { t } = useAdminText()
  const root = useBringUp<HTMLDivElement>(open)
  // Refs are for the save queue only (effects and event handlers), never for drawing.
  const draftRef = useRef<AppearanceDoc | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const inflight = useRef<Promise<void>>(Promise.resolve())

  const fail = (e: Error) => {
    setError(e.message)
    setStatus('error')
  }

  useEffect(() => {
    loadAppearance()
      .then((doc) => {
        setDraft(doc)
        setUnpublished(doc._status === 'draft')
        setStatus('idle')
      })
      .catch(fail)
  }, [])

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  // Saves run one after another, so an older draft never lands after a newer one.
  const queue = (publish: boolean) => {
    inflight.current = inflight.current.then(async () => {
      if (!draftRef.current) return
      setStatus(publish ? 'publishing' : 'saving')
      try {
        await saveAppearance(appearanceBody(draftRef.current), publish)
        setUnpublished(!publish)
        // A change made meanwhile keeps «not saved yet».
        setStatus((st) => (st === 'saving' ? 'saved' : st === 'publishing' ? 'published' : st))
        setError('')
        onSaved()
      } catch (e) {
        fail(e as Error)
      }
    })
  }

  // A pause after the last change saves the draft.
  useEffect(() => {
    if (!edits) return
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      queue(false)
    }, 500)
    return () => window.clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edits])

  // From the latest draft, so quick changes in a row all count.
  const change = (fn: (d: AppearanceDoc) => AppearanceDoc) => {
    setDraft((d) => d && fn(d))
    setStatus('dirty')
    setEdits((n) => n + 1)
  }

  /** Publishes what is on screen; a pending draft save is not needed first. */
  const publish = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    queue(true)
  }

  const statusLine = <p className={s.hint} role="status">{status === 'error' ? `${t(STATUS_TEXT.error)}: ${t(error)}` : (STATUS_TEXT[status] && t(STATUS_TEXT[status])) || (unpublished ? t('Utkast – ikke publisert') : t('Publisert'))}</p>

  if (!draft) {
    return (
      <div ref={root} className={p.inspector}>
        <h2 className={s.panelTitle}>{t('Stil')}</h2>
        {statusLine}
      </div>
    )
  }

  const theme = mergeAppearance(base, draft)
  const problems = appearanceProblems(theme, t)
  const slots = slotsWithFont(fontSlots, draft.fonts)
  const set = (path: string[], value: unknown) => change((d) => setAt(d, path, value))
  const pickFont = (role: FontRole, f: Family) => change((d) => withFamily(d, role, f))

  return (
    <div ref={root} className={p.inspector}>
      <h2 className={s.panelTitle}>{t('Stil for hele nettstedet')}</h2>
      <p className={s.hint}>{t('Gjelder alle sider. Du ser endringene her med en gang; besøkende ser dem når du publiserer stilen.')}</p>

      <fieldset className={p.pickGroup}>
        <legend>{t('Skrift')}</legend>
        {slots.length < 2 ? (
          <p className={s.hint}>
            {t('Nettstedet har én skrift. Last opp flere under «Skriftfiler» i')} <a href={appearanceHref}>{t('Utseende for nettstedet')}</a>
            {t(', så kan du velge dem her.')}
          </p>
        ) : (
          (Object.keys(FONT_ROLES) as FontRole[]).map((fontRole) => (
            <SlotPicker key={fontRole} label={t(FONT_ROLES[fontRole].label)} slots={slots} current={familyOf(theme, fontRole)} onPick={(f) => pickFont(fontRole, f)} />
          ))
        )}
      </fieldset>

      <fieldset className={p.pickGroup}>
        <legend>{t('Farger')}</legend>
        {(Object.keys(COLOR_VARS) as ColorKey[]).map((key) => {
          const id = `${idBase}-color-${key}`
          return (
            <div key={key} className={p.colorRow}>
              <input id={id} type="color" value={theme.colors[key]} onChange={(e) => set(['colors', key], e.target.value)} />
              <label htmlFor={id}>{t(COLOR_LABELS[key])}</label>
              {draft.colors?.[key] && (
                <button type="button" className={p.inlineLink} onClick={() => set(['colors', key], null)}>
                  {t('Tilbakestill')}
                </button>
              )}
            </div>
          )
        })}
      </fieldset>

      <fieldset className={p.pickGroup}>
        <legend>{t('Knapper')}</legend>
        <div className={p.choices}>
          <button type="button" aria-pressed={!draft.radius?.button} onClick={() => set(['radius', 'button'], null)}>
            <span className={p.shape} style={{ borderRadius: base.radius.button }} aria-hidden /> {t('Standard')}
          </button>
          {BUTTON_SHAPES.map((o) => (
            <button key={o.value} type="button" aria-pressed={draft.radius?.button === o.value} onClick={() => set(['radius', 'button'], o.value)}>
              <span className={p.shape} style={{ borderRadius: o.value }} aria-hidden /> {t(o.label)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={p.pickGroup}>
        <legend>{t('Toppen av siden')}</legend>
        <div className={p.choices} data-single>
          <button type="button" aria-pressed={!draft.header?.layout} onClick={() => set(['header', 'layout'], null)}>
            {t('Standard')}{base.header?.layout ? `: ${t(HEADER_LABELS[base.header.layout])}` : ''}
          </button>
          {HEADER_LAYOUTS.map((v) => (
            <button key={v} type="button" aria-pressed={draft.header?.layout === v} onClick={() => set(['header', 'layout'], v)}>
              {t(HEADER_LABELS[v])}
            </button>
          ))}
        </div>
      </fieldset>

      <div className={p.publishBox}>
        {problems.length > 0 && (
          <div className={p.problems}>
            <p>{t('Kan ikke publiseres ennå:')}</p>
            <ul>
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}
        {statusLine}
        <button
          type="button"
          className={s.primary}
          disabled={!(unpublished || status === 'dirty') || problems.length > 0 || status === 'publishing'}
          onClick={publish}
        >
          {t('Publiser stilen')}
        </button>
        <a href={appearanceHref} className={s.btn}>
          {t('Alle valg for utseendet')}
        </a>
      </div>
    </div>
  )
}

/** One role's font: a choice among the slots that have a typeface. */
function SlotPicker({ label, slots, current, onPick }: { label: string; slots: Family[]; current: Family; onPick: (f: Family) => void }) {
  const id = useId()
  const { t } = useAdminText()
  return (
    <div className={p.styleRow}>
      <span id={id}>{label}</span>
      <div className={p.segments} role="group" aria-labelledby={id}>
        {slots.map((f) => (
          <button key={f} type="button" aria-pressed={current === f} onClick={() => onPick(f)}>
            {t(SLOT_SHORT[f])}
          </button>
        ))}
      </div>
    </div>
  )
}
