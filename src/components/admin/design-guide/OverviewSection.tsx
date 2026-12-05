'use client'
import { COLOR_LABELS, HEADER_LABELS, MOTION_LABELS, TYPE_LABELS } from '@/lib/appearance'
import type { Translate } from '@/lib/admin-i18n'
import type { DesignGuideRecord } from '@/lib/design-guide/types'
import { differences, type Difference } from '@/lib/design-guide/view'
import type { Theme } from '@/lib/theme'
import type { TypeKey } from '@/lib/theme-tokens'

import { Notes } from './Inputs'
import s from './guide.module.css'
import { FONT_STACK } from './TypeSection'

const FIELD: Record<string, string> = {
  size: 'størrelse',
  sizeMobile: 'størrelse på mobil',
  weight: 'tykkelse',
  transform: 'bokstaver',
  family: 'skrift',
  text: 'Tekstbredde',
  content: 'Innholdsbredde',
  wide: 'Bred',
  gutter: 'Sidemarg',
  gutterMobile: 'Sidemarg på mobil',
  paddingX: 'Luft på sidene',
  paddingY: 'Luft over og under',
  borderWidth: 'Kantlinje',
  radius: 'Hjørner',
  shadow: 'Skygge',
  underline: 'Strek under',
}
const GROUP: Record<Difference['group'], string> = { color: 'Farge', type: 'Skrift', containers: 'Layout', spacing: 'Avstand', button: 'Knapper', card: 'Kort', link: 'Lenker', header: 'Toppen av siden', motion: 'Bevegelse' }

function what(d: Difference, t: Translate): string {
  if (d.group === 'color') return `${t(GROUP.color)}: ${t(COLOR_LABELS[d.key as keyof typeof COLOR_LABELS] ?? d.key)}`
  if (d.group === 'type') {
    const [k, f] = d.key.split('.')
    return `${t(TYPE_LABELS[k as TypeKey] ?? k)}, ${t(FIELD[f] ?? f)}`
  }
  if (d.group === 'spacing') return `${t(GROUP.spacing)} ${d.key.toUpperCase()}`
  if (d.group === 'header' || d.group === 'motion') return t(GROUP[d.group])
  return `${t(GROUP[d.group])}: ${t(FIELD[d.key] ?? d.key)}`
}

function value(d: Difference, v: string, t: Translate): string {
  if (d.group === 'header') return t(HEADER_LABELS[v as keyof typeof HEADER_LABELS] ?? v)
  if (d.group === 'motion') return t(MOTION_LABELS[v as keyof typeof MOTION_LABELS] ?? v)
  return v || '—'
}

type Props = {
  siteName: string
  theme: Theme
  original: DesignGuideRecord | null
  intro: string | null | undefined
  setIntro: (v: string) => void
  unpublished: boolean
  problems: string[]
  canEdit: boolean
  t: Translate
  language: string
}

/** The cover and «Oversikt»: the site, where the design came from, the state of the look, and how the new site differs from the old. */
export function OverviewSection({ siteName, theme, original, intro, setIntro, unpublished, problems, canEdit, t, language }: Props) {
  const diffs = differences(original, theme)
  const measured = original?.measuredAt ? new Date(original.measuredAt).toLocaleDateString(language === 'en' ? 'en-GB' : 'nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }) : null
  return (
    <>
      <header className={s.cover} style={{ background: theme.colors.brandDark, color: '#ffffff' }}>
        <p className={s.coverMeta}>{t('Designmanual')}</p>
        <h1 style={{ fontFamily: FONT_STACK.display }}>{siteName}</h1>
        {original?.source && (
          <p className={s.coverMeta}>
            {measured ? t('Målt på {source} {date}', { source: original.source, date: measured }) : t('Målt på {source}', { source: original.source })}
          </p>
        )}
        <div className={s.chips}>
          <span className={s.chip}>{t(unpublished ? 'Utseendet har et utkast som ikke er publisert' : 'Utseendet er publisert')}</span>
          <span className={s.chip} data-tone={problems.length ? 'bad' : 'good'}>
            {problems.length ? t('{n} problemer hindrer publisering', { n: problems.length }) : t('Alle tekstfarger har nok kontrast')}
          </span>
        </div>
      </header>

      <section id="oversikt" className={s.section} style={{ borderTop: 0 }} aria-labelledby="dg-oversikt">
        <h2 id="dg-oversikt">{t('Oversikt')}</h2>
        {!original && <p className={s.lede}>{t('Ingen måling fra et gammelt nettsted ennå. Manualen viser utseendet nettstedet har nå.')}</p>}
        <Notes label={t('Innledning')} value={intro} onChange={setIntro} disabled={!canEdit} placeholder={t('Hva står merkevaren for, og hvem skriver vi for?')} />
        {problems.length > 0 && (
          <ul className={s.small} role="alert">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {original && (
          <>
            <h3 className={s.sub}>{t('Gamle og nye nettsted')}</h3>
            {diffs.length ? (
              <table className={s.diffs}>
                <thead>
                  <tr>
                    <th scope="col">{t('Hva')}</th>
                    <th scope="col">{t('Gamle nettsted')}</th>
                    <th scope="col">{t('Nå')}</th>
                  </tr>
                </thead>
                <tbody>
                  {diffs.map((d) => (
                    <tr key={`${d.group}.${d.key}`}>
                      <td>{what(d, t)}</td>
                      <td>{value(d, d.was, t)}</td>
                      <td>{value(d, d.now, t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className={s.lede}>{t('Det nye nettstedet tegner alt som ble målt, likt det gamle.')}</p>
            )}
            {(original.notes?.length ?? 0) > 0 && (
              <details className={s.edit}>
                <summary>{t('Merknader fra målingen ({n})', { n: original.notes!.length })}</summary>
                <ul className={s.small}>
                  {original.notes!.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </section>
    </>
  )
}
