'use client'
import type { Translate } from '@/lib/admin-i18n'
import type { DesignGuideData } from '@/lib/design-guide/types'

import { Notes } from './Inputs'
import s from './guide.module.css'

type Rule = NonNullable<DesignGuideData['rules']>[number]

type Props = {
  rules: Rule[]
  setRules: (rules: Rule[]) => void
  notes: DesignGuideData['notes']
  setLogoNote: (v: string) => void
  canEdit: boolean
  t: Translate
}

/** «Regler»: do and don't, as the move wrote them from the old site and as editors change them. */
export function RulesSection({ rules, setRules, notes, setLogoNote, canEdit, t }: Props) {
  const update = (i: number, patch: Partial<Rule>) => setRules(rules.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const column = (kind: Rule['kind']) => (
    <div>
      <h3 className={s.sub}>{t(kind === 'do' ? 'Gjør' : 'Unngå')}</h3>
      <ul className={s.ruleList}>
        {rules.map((r, i) =>
          r.kind !== kind ? null : (
            <li key={r.id ?? i} className={s.rule} data-kind={kind}>
              <span className={s.ruleMark} aria-hidden>
                {kind === 'do' ? '✓' : '✗'}
              </span>
              {canEdit ? (
                <textarea className={s.textarea} style={{ minHeight: 44 }} aria-label={t('Regel')} value={r.text} onChange={(e) => update(i, { text: e.target.value })} />
              ) : (
                <p>{r.text}</p>
              )}
              {canEdit && (
                <span>
                  <button type="button" className={s.iconButton} title={t(kind === 'do' ? 'Flytt til «Unngå»' : 'Flytt til «Gjør»')} aria-label={t(kind === 'do' ? 'Flytt til «Unngå»' : 'Flytt til «Gjør»')} onClick={() => update(i, { kind: kind === 'do' ? 'dont' : 'do' })}>
                    ⇄
                  </button>
                  <button type="button" className={s.iconButton} title={t('Fjern regelen')} aria-label={t('Fjern regelen')} onClick={() => setRules(rules.filter((_, j) => j !== i))}>
                    ×
                  </button>
                </span>
              )}
            </li>
          ),
        )}
      </ul>
      {canEdit && (
        <button type="button" className={s.button} style={{ marginTop: 8 }} onClick={() => setRules([...rules, { kind, text: '' }])}>
          {t(kind === 'do' ? 'Legg til en «gjør»-regel' : 'Legg til en «unngå»-regel')}
        </button>
      )}
    </div>
  )
  return (
    <section id="regler" className={s.section} aria-labelledby="dg-regler">
      <h2 id="dg-regler">{t('Regler')}</h2>
      <p className={s.lede}>{t('Reglene som holder nettstedet likt fra side til side. Flyttingen skrev de første ut fra det gamle nettstedet; endre dem fritt.')}</p>
      {!rules.length && <p className={s.small}>{t('Ingen regler ennå.')}</p>}
      <div className={s.rules}>
        {column('do')}
        {column('dont')}
      </div>
      <Notes label={t('Logo og bilder')} value={notes?.logo} onChange={setLogoNote} disabled={!canEdit} placeholder={t('For eksempel: logoen står alltid på hvit bakgrunn; bilder viser ekte mennesker, ikke illustrasjoner.')} />
    </section>
  )
}
