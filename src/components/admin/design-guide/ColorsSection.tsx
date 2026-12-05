'use client'
import { COLOR_LABELS } from '@/lib/appearance'
import { COLOR_USE, contrastOf } from '@/lib/design-guide/view'
import { COLOR_VARS, contrastRatio, type ColorKey } from '@/lib/theme'

import { ColorInput, Notes, valueAt, type SectionProps } from './Inputs'
import s from './guide.module.css'

const ROLES = Object.keys(COLOR_VARS) as ColorKey[]
const pct = (n: number | null) => `${Math.round((n ?? 0) * 100)} %`
const ratio = (n: number) => `${String(n).replace('.', ',')}:1`

/** «Farger»: each colour of the theme with what it is for, its contrast and the old site's value; then the old site's palette as painted. */
export function ColorsSection({ base, theme, draft, original, canEdit, set, notes, setNote, t }: SectionProps) {
  const palette = original?.palette ?? []
  const measured = palette.some((p) => p.background !== null)
  const total = palette.reduce((n, p) => n + (p.background ?? 0), 0) || 1
  return (
    <section id="farger" className={s.section} aria-labelledby="dg-farger">
      <h2 id="dg-farger">{t('Farger')}</h2>
      <p className={s.lede}>{t('Nettstedets åtte farger og hva de brukes til. All tekst skal ha minst 4,5:1 kontrast mot bakgrunnen den står på.')}</p>
      <div className={s.swatches}>
        {ROLES.map((key) => {
          const hex = theme.colors[key]
          const old = original?.colors?.[key]
          const was = old?.original ?? old?.value
          const onIt = contrastRatio('#ffffff', hex) >= contrastRatio(theme.colors.ink, hex) ? '#ffffff' : theme.colors.ink
          return (
            <article key={key} className={s.swatch}>
              <div className={s.chipColor} style={{ background: hex, color: onIt }}>
                <span aria-hidden>Aa</span>
                <span className={s.hex} style={{ fontSize: '0.875rem' }}>
                  {hex}
                </span>
              </div>
              <div className={s.swatchBody}>
                <p>
                  <strong>{t(COLOR_LABELS[key])}</strong>
                </p>
                <p className={s.small}>{t(COLOR_USE[key])}</p>
                <div className={s.badges}>
                  {contrastOf(theme, key).map((c) => (
                    <span key={`${c.fg}-${c.bg}`} className={s.chip} data-tone={c.ok ? 'good' : 'bad'} title={t(c.ok ? 'Nok kontrast for tekst' : 'For lite kontrast for tekst')}>
                      {c.ok ? '✓' : '✗'} {ratio(c.ratio)} · {t('{fg} på {bg}', { fg: t(COLOR_LABELS[c.fg]), bg: t(COLOR_LABELS[c.bg]).toLowerCase() })}
                    </span>
                  ))}
                </div>
                {was && was !== hex && (
                  <p className={s.small}>
                    {t('Gamle nettsted')}: <span className={s.hex}>{was}</span>
                    {old?.original && ` (${t('gjort mørkere for kontrast')})`}
                  </p>
                )}
                {canEdit && (
                  <ColorInput
                    label={t('Endre')}
                    value={valueAt(draft, ['colors', key]) as string | null}
                    current={hex}
                    inherited={base.colors[key]}
                    onChange={(v) => set(['colors', key], v)}
                  />
                )}
              </div>
            </article>
          )
        })}
      </div>

      {measured && (
        <>
          <h3 className={s.sub}>{t('Fargene slik det gamle nettstedet maler dem')}</h3>
          <p className={s.lede}>{t('Andel av flatene, teksten og lenkene på sidene som ble målt.')}</p>
          <div className={s.palette} role="img" aria-label={t('Fargene slik det gamle nettstedet maler dem')}>
            {palette
              .filter((p) => (p.background ?? 0) > 0)
              .map((p) => (
                <span key={p.hex} style={{ background: p.hex, flexGrow: (p.background ?? 0) / total }} title={`${p.hex} ${pct(p.background)}`} />
              ))}
          </div>
          <ul className={s.paletteList}>
            {palette.map((p) => (
              <li key={p.hex}>
                <span className={s.dot} style={{ background: p.hex }} aria-hidden />
                <span>
                  <span className={s.hex}>{p.hex}</span>
                  {p.role && <> · {t(COLOR_LABELS[p.role])}</>}
                  <br />
                  <span className={s.small}>
                    {t('Flater')} {pct(p.background)} · {t('Tekst')} {pct(p.text)} · {t('Lenker og knapper')} {pct(p.action)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Notes label={t('Notater om fargene')} value={notes?.colors} onChange={(v) => setNote('colors', v)} disabled={!canEdit} placeholder={t('For eksempel: merkefargen brukes sparsomt, bare på knapper og lenker.')} />
    </section>
  )
}
