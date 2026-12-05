'use client'
import { useState, type CSSProperties } from 'react'

import { FAMILY_LABELS, TRANSFORM_LABELS, TYPE_LABELS } from '@/lib/appearance'
import { lengthLabel, px, SCALE_NAMES, typeStyle } from '@/lib/design-guide/view'
import { FAMILIES, TRANSFORMS, TYPE_KEYS, type Family, type TypeKey, type TypeStyle } from '@/lib/theme-tokens'

import { Choice, Notes, TokenInput, valueAt, type SectionProps } from './Inputs'
import s from './guide.module.css'

/** The site's font variables (site/fonts.ts, uploaded fonts), set on the manual by DesignGuideView. */
export const FONT_STACK: Record<Family, string> = {
  text: 'var(--font-site), system-ui, sans-serif',
  display: 'var(--font-site-display, var(--font-site)), system-ui, sans-serif',
  accent: 'var(--font-site-accent, var(--font-site)), system-ui, sans-serif',
}

const SAMPLE: Partial<Record<TypeKey, string>> = {
  body: 'Brødtekst er det leserne bruker mest tid på. Linjene skal være korte nok til å leses lett, med luft nok til at øyet finner neste linje.',
  lead: 'En ingress sier kort hva siden handler om.',
  eyebrow: 'Liten tekst over overskrift',
  small: 'Liten tekst til bildetekster og merknader.',
  figure: '1 234',
}

/** A type style as CSS, at the desktop or the phone size. */
export function typeCss(st: TypeStyle, mobile: boolean): CSSProperties {
  return {
    fontFamily: FONT_STACK[st.family ?? 'text'],
    fontSize: (mobile && st.sizeMobile) || st.size,
    lineHeight: st.lineHeight,
    fontWeight: st.weight,
    letterSpacing: st.letterSpacing,
    textTransform: st.transform,
  }
}

const num = (v: string | number | undefined) => String(v ?? '').replace('.', ',')

/** «Skrift»: the fonts by role, with the old site's fonts, and every type style drawn in the real font, editable in place. */
export function TypeSection({ base, theme, draft, original, canEdit, set, notes, setNote, t, fontSlots }: SectionProps & { fontSlots: Family[] }) {
  const [mobile, setMobile] = useState(false)
  const roles = FAMILIES.filter((f) => fontSlots.includes(f) || original?.fonts?.[f])
  const scale = original?.scale
  return (
    <section id="skrift" className={s.section} aria-labelledby="dg-skrift">
      <h2 id="dg-skrift">{t('Skrift')}</h2>
      <p className={s.lede}>{t('Skriftene og tekststilene. Prøvene under bruker nettstedets egne skrifter.')}</p>
      <div className={s.fonts}>
        {roles.map((role) => {
          const old = original?.fonts?.[role]
          const used = TYPE_KEYS.filter((k) => (typeStyle(theme, k).family ?? 'text') === role && (theme.typography?.[k] || role === 'text'))
          return (
            <article key={role} className={s.fontCard}>
              <p className={s.small}>{t(FAMILY_LABELS[role])}</p>
              <p className={s.glyphs} style={{ fontFamily: FONT_STACK[role] }}>
                Aa Bb Ææ Øø Åå 0123
              </p>
              {old && (
                <p className={s.small}>
                  {t('Gamle nettsted')}: <strong>{old.name}</strong>
                  {old.lookAlike && (
                    <>
                      {' '}
                      · {t('gratis erstatning')}: {old.lookAlike.family}
                    </>
                  )}
                </p>
              )}
              {!fontSlots.includes(role) && <p className={s.small}>{t('Ikke lastet inn ennå: tekststilene bruker brødtekstskriften.')}</p>}
              {used.length > 0 && (
                <p className={s.small}>
                  {t('Brukes til')}: {used.map((k) => t(TYPE_LABELS[k])).join(', ')}
                </p>
              )}
            </article>
          )
        })}
      </div>

      {scale && (
        <p className={s.lede} style={{ marginTop: 'var(--base)' }}>
          {t('Gamle nettsted: brødtekst {size} px, overskrifter i en skala på {ratio}', { size: Math.round(scale.base), ratio: num(scale.ratio) })}
          {scale.name ? ` (${t(SCALE_NAMES[scale.name] ?? scale.name)})` : ''}.
        </p>
      )}

      <h3 className={s.sub}>{t('Tekststiler')}</h3>
      <div className={s.toggle} role="group" aria-label={t('Skjermstørrelse')}>
        <button type="button" aria-pressed={!mobile} onClick={() => setMobile(false)}>
          {t('Nettbrett og PC')}
        </button>
        <button type="button" aria-pressed={mobile} onClick={() => setMobile(true)}>
          {t('Mobil')}
        </button>
      </div>
      {TYPE_KEYS.map((key) => {
        const st = typeStyle(theme, key)
        const own = Boolean(theme.typography?.[key])
        const size = (mobile && st.sizeMobile) || st.size
        const old = original?.type?.[key]
        const oldSize = old && ((mobile && old.sizeMobile) || old.size)
        const b = base.typography?.[key] ?? {}
        const path = (f: string) => ['typography', key, f]
        return (
          <div key={key} className={s.specimen}>
            <div className={s.specimenHead}>
              <strong>{t(TYPE_LABELS[key])}</strong>
              <span>
                {Math.round(px(size) ?? 0)} px · {num(st.lineHeight)} · {st.weight}
                {st.transform && st.transform !== 'none' ? ` · ${t(TRANSFORM_LABELS[st.transform])}` : ''} · {t(FAMILY_LABELS[st.family ?? 'text'])}
                {!own && ` · ${t('kitets standard')}`}
                {oldSize && Math.abs((px(oldSize) ?? 0) - (px(size) ?? 0)) >= 1 ? ` · ${t('gamle nettsted')} ${Math.round(px(oldSize) ?? 0)} px` : ''}
              </span>
            </div>
            <p className={s.sample} style={typeCss(st, mobile)}>
              {t(SAMPLE[key] ?? 'Vi bygger for fremtiden')}
            </p>
            {canEdit && (
              <details className={s.edit}>
                <summary>{t('Endre {style}', { style: t(TYPE_LABELS[key]).toLowerCase() })}</summary>
                <div className={s.fields}>
                  <TokenInput label={t('Størrelse')} hint={t('Fra nettbrett og opp.')} value={valueAt(draft, path('size'))} placeholder={b.size} onChange={(v) => set(path('size'), v)} />
                  <TokenInput label={t('Størrelse på mobil')} value={valueAt(draft, path('sizeMobile'))} placeholder={b.sizeMobile} onChange={(v) => set(path('sizeMobile'), v)} />
                  <TokenInput label={t('Linjehøyde')} value={valueAt(draft, path('lineHeight'))} placeholder={b.lineHeight} onChange={(v) => set(path('lineHeight'), v)} />
                  <TokenInput label={t('Bokstavavstand')} value={valueAt(draft, path('letterSpacing'))} placeholder={b.letterSpacing} onChange={(v) => set(path('letterSpacing'), v)} />
                  <TokenInput label={t('Tykkelse')} numeric value={valueAt(draft, path('weight'))} placeholder={b.weight} onChange={(v) => set(path('weight'), v)} />
                  <Choice
                    label={t('Bokstaver')}
                    value={valueAt(draft, path('transform'))}
                    inherited={t('Standard: {value}', { value: t(TRANSFORM_LABELS[b.transform ?? 'none']) })}
                    options={TRANSFORMS.map((v) => ({ value: v, label: t(TRANSFORM_LABELS[v]) }))}
                    onChange={(v) => set(path('transform'), v)}
                  />
                  <Choice
                    label={t('Skrift')}
                    value={valueAt(draft, path('family'))}
                    inherited={t('Standard: {value}', { value: t(FAMILY_LABELS[b.family ?? 'text']) })}
                    options={FAMILIES.map((v) => ({ value: v, label: t(FAMILY_LABELS[v]) }))}
                    onChange={(v) => set(path('family'), v)}
                  />
                </div>
                {old && (
                  <p className={s.small}>
                    {t('Gamle nettsted')}: {lengthLabel(old.size)}
                    {old.sizeMobile ? ` / ${lengthLabel(old.sizeMobile)}` : ''} · {num(old.lineHeight)} · {old.weight}
                  </p>
                )}
              </details>
            )}
          </div>
        )
      })}
      <Notes label={t('Notater om skriften')} value={notes?.typography} onChange={(v) => setNote('typography', v)} disabled={!canEdit} placeholder={t('For eksempel: overskrifter er korte, aldri over to linjer.')} />
    </section>
  )
}
