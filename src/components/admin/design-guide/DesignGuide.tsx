'use client'
import { useMemo, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { appearanceProblems, mergeAppearance } from '@/lib/appearance'
import type { DesignGuideData, NoteKey } from '@/lib/design-guide/types'
import type { Theme } from '@/lib/theme'
import type { Family } from '@/lib/theme-tokens'
import { setAt } from '@/lib/visual-editor/schema'
import { appearanceBody } from '@/lib/visual-editor/style'

import { saveAppearance, saveDesignGuide, type AppearanceDoc } from '../../visual-editor/api'
import { ColorsSection } from './ColorsSection'
import { MeasuresSection } from './MeasuresSection'
import { OverviewSection } from './OverviewSection'
import { RulesSection } from './RulesSection'
import { TypeSection } from './TypeSection'
import s from './guide.module.css'

type Props = {
  base: Theme
  initialAppearance: AppearanceDoc
  initialGuide: DesignGuideData
  canEdit: boolean
  /** One site: publishers may change the look too; with several, only admins. */
  publishers: boolean
  fontSlots: Family[]
  siteName: string
  previewHref: string
  appearanceHref: string
}

type Status = 'idle' | 'dirty' | 'saving' | 'saved' | 'publishing' | 'published' | 'error'
const STATUS_TEXT: Record<Exclude<Status, 'idle' | 'error'>, string> = {
  dirty: 'Endringer ikke lagret ennå',
  saving: 'Lagrer …',
  saved: 'Lagret. Utseendet er et utkast til du publiserer.',
  publishing: 'Publiserer utseendet …',
  published: 'Utseendet er publisert',
}

const LINKS = [
  ['oversikt', 'Oversikt'],
  ['farger', 'Farger'],
  ['skrift', 'Skrift'],
  ['avstand', 'Avstand'],
  ['layout', 'Layout'],
  ['komponenter', 'Komponenter'],
  ['regler', 'Regler'],
] as const

/**
 * The manual on screen. Colours, type and measures are a draft of «Utseende for nettstedet»
 * (one source for the site and the manual); introduction, notes and rules are the manual's own.
 * «Lagre» saves both; «Publiser utseendet» publishes the look, refused while text is hard to read.
 */
export function DesignGuide({ base, initialAppearance, initialGuide, canEdit, publishers, fontSlots, siteName, previewHref, appearanceHref }: Props) {
  const { t, language } = useAdminText()
  const [draft, setDraft] = useState<AppearanceDoc>(initialAppearance)
  const [guide, setGuide] = useState<DesignGuideData>(initialGuide)
  const [changed, setChanged] = useState({ look: false, guide: false })
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [unpublished, setUnpublished] = useState(initialAppearance._status === 'draft')
  const theme = useMemo(() => mergeAppearance(base, appearanceBody(draft)), [base, draft])
  const problems = useMemo(() => appearanceProblems(theme, t), [theme, t])

  const touch = (part: 'look' | 'guide') => {
    setChanged((c) => ({ ...c, [part]: true }))
    setStatus('dirty')
  }
  const set = (path: string[], value: unknown) => {
    setDraft((d) => setAt(d, path, value === '' ? null : value))
    touch('look')
  }
  const setGuideField = (fn: (g: DesignGuideData) => DesignGuideData) => {
    setGuide(fn)
    touch('guide')
  }
  const setNote = (key: NoteKey, v: string) => setGuideField((g) => ({ ...g, notes: { ...g.notes, [key]: v } }))

  const save = async (publish: boolean) => {
    setStatus(publish ? 'publishing' : 'saving')
    try {
      if (changed.guide) {
        const rules = (guide.rules ?? []).filter((r) => r.text.trim())
        const saved = await saveDesignGuide({ intro: guide.intro ?? null, notes: guide.notes ?? {}, rules })
        setGuide((g) => ({ ...g, rules: saved.rules ?? rules }))
      }
      if (changed.look || publish) {
        await saveAppearance(appearanceBody(draft), publish)
        setUnpublished(!publish)
      }
      setChanged({ look: false, guide: false })
      setError('')
      setStatus(publish ? 'published' : 'saved')
    } catch (e) {
      setError((e as Error).message)
      setStatus('error')
    }
  }

  const busy = status === 'saving' || status === 'publishing'
  const dirty = changed.look || changed.guide
  const section = { base, theme, draft, original: guide.original ?? null, canEdit, set, notes: guide.notes, setNote, t }
  const statusText = status === 'error' ? `${t('Noe gikk galt')}: ${t(error)}` : status === 'idle' ? '' : t(STATUS_TEXT[status])

  return (
    <div className={s.guide}>
      <div className={s.bar}>
        <nav className={s.nav} aria-label={t('Deler av manualen')}>
          {LINKS.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {t(label)}
            </a>
          ))}
        </nav>
        <div className={s.actions}>
          <p className={s.status} role="status" data-error={status === 'error' || undefined}>
            {statusText}
          </p>
          <a className={s.button} href={previewHref} target="_blank" rel="noopener">
            <span className={s.long}>{t('Se utkastet på nettstedet')}</span>
            <span className={s.short}>{t('Forhåndsvis')}</span>
          </a>
          {canEdit && (
            <>
              <button type="button" className={s.button} disabled={busy || !dirty} onClick={() => save(false)}>
                {t('Lagre')}
              </button>
              <button
                type="button"
                className={s.button}
                data-primary
                disabled={busy || problems.length > 0 || (!dirty && !unpublished)}
                title={problems.length ? t('Rett problemene i oversikten først.') : undefined}
                onClick={() => save(true)}
              >
                <span className={s.long}>{t('Publiser utseendet')}</span>
                <span className={s.short}>{t('Publiser')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!canEdit && (
        <p role="note" className={s.lede} style={{ marginTop: 'var(--base)' }}>
          {publishers
            ? t('Rollen din kan se designmanualen, men ikke endre den, fordi den gjelder hele nettstedet. Be en utgiver eller en administrator om endringer.')
            : t('Rollen din kan se designmanualen, men ikke endre den, fordi den gjelder alle nettstedene. Be en administrator om endringer.')}
        </p>
      )}

      <OverviewSection
        siteName={siteName}
        theme={theme}
        original={guide.original ?? null}
        intro={guide.intro}
        setIntro={(v) => setGuideField((g) => ({ ...g, intro: v }))}
        unpublished={unpublished}
        problems={problems}
        canEdit={canEdit}
        t={t}
        language={language}
      />
      <ColorsSection {...section} />
      <TypeSection {...section} fontSlots={fontSlots} />
      <MeasuresSection {...section} />
      <RulesSection rules={guide.rules ?? []} setRules={(rules) => setGuideField((g) => ({ ...g, rules }))} notes={guide.notes} setLogoNote={(v) => setNote('logo', v)} canEdit={canEdit} t={t} />
      <p className={s.small}>
        {t('Header, bunntekst, artikler og blokkenes utseende endrer du i')} <a href={appearanceHref}>{t('Utseende for nettstedet')}</a>.
      </p>
    </div>
  )
}
