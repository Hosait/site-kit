'use client'
import { HEADER_LABELS, LINK_COLOR_LABELS, MOTION_LABELS, SHADOW_LABELS, TRANSFORM_LABELS, UNDERLINE_LABELS } from '@/lib/appearance'
import { lengthLabel, measures, px } from '@/lib/design-guide/view'
import { DEFAULT_BUTTON, DEFAULT_CONTAINERS, DEFAULT_SPACING, HEADER_LAYOUTS, MOTIONS, SHADOW_KEYS, SHADOWS, TRANSFORMS } from '@/lib/theme-tokens'

import { Choice, Notes, TokenInput, valueAt, type SectionProps } from './Inputs'
import s from './guide.module.css'
import { FONT_STACK } from './TypeSection'

const STEPS = ['s', 'm', 'l', 'xl'] as const

/** «Avstand», «Layout og marger» and «Komponenter»: the measures of the page and its buttons, cards and links, drawn and editable. */
export function MeasuresSection({ base, theme, draft, original, canEdit, set, notes, setNote, t }: SectionProps) {
  const m = measures(theme)
  const field = (group: string, key: string, label: string, inherited: unknown, hint?: string, numeric?: boolean) => (
    <TokenInput key={`${group}.${key}`} label={label} hint={hint} numeric={numeric} value={valueAt(draft, [group, key])} placeholder={inherited === undefined ? undefined : String(inherited)} onChange={(v) => set([group, key], v)} />
  )
  const unit = original?.spacing?.unit
  const wide = px(m.containers.wide) ?? 1408
  const share = (v: string) => `${Math.min(100, Math.round(((px(v) ?? 0) / wide) * 100))}%`
  const b = base.button ?? {}
  const c = base.card ?? {}
  const headerHeight = original?.layout?.header?.height
  return (
    <>
      <section id="avstand" className={s.section} aria-labelledby="dg-avstand">
        <h2 id="dg-avstand">{t('Avstand')}</h2>
        <p className={s.lede}>
          {t('Luften over og under seksjoner: valgene S, M, L og XL i hver blokks «Seksjonsoppsett».')}
          {unit ? ` ${t('Det gamle nettstedet følger et {unit} px-rutenett.', { unit })}` : ''}
        </p>
        <div className={s.scale}>
          {STEPS.map((k) => (
            <div key={k} className={s.step}>
              <span style={{ height: Math.min(160, px(m.spacing[k]) ?? 0) }} aria-hidden />
              <strong>{k.toUpperCase()}</strong>
              <span>{lengthLabel(m.spacing[k])}</span>
            </div>
          ))}
        </div>
        {canEdit && (
          <details className={s.edit}>
            <summary>{t('Endre avstandene')}</summary>
            <div className={s.fields}>{STEPS.map((k) => field('spacing', k, k.toUpperCase(), base.spacing?.[k] ?? DEFAULT_SPACING[k]))}</div>
          </details>
        )}
        <Notes label={t('Notater om avstand')} value={notes?.spacing} onChange={(v) => setNote('spacing', v)} disabled={!canEdit} />
      </section>

      <section id="layout" className={s.section} aria-labelledby="dg-layout">
        <h2 id="dg-layout">{t('Layout og marger')}</h2>
        <p className={s.lede}>{t('Hvor bredt innholdet kan bli, og margen mot kanten av skjermen.')}</p>
        <div className={s.frame} aria-hidden>
          <div className={s.box}>
            <span>
              {t('Bred')} · {lengthLabel(m.containers.wide)}
            </span>
            <div className={s.box} style={{ width: share(m.containers.content) }}>
              <span>
                {t('Innhold')} · {lengthLabel(m.containers.content)}
              </span>
              <div className={`${s.box} ${s.textLines}`} style={{ width: `${Math.round(((px(m.containers.text) ?? 0) / (px(m.containers.content) ?? 1)) * 100)}%`, maxWidth: '100%' }}>
                <span style={{ display: 'block', height: 'auto', background: 'none', margin: '0 0 8px' }}>
                  {t('Tekst')} · {lengthLabel(m.containers.text)}
                </span>
                <span />
                <span />
                <span style={{ width: '70%' }} />
              </div>
            </div>
          </div>
        </div>
        <p className={s.small}>
          {t('Sidemarg')}: {lengthLabel(m.containers.gutter)} · {t('på mobil')}: {lengthLabel(m.containers.gutterMobile)}
          {headerHeight ? ` · ${t('Toppen var {height} px høy på det gamle nettstedet', { height: headerHeight })}` : ''}
        </p>
        {canEdit && (
          <details className={s.edit}>
            <summary>{t('Endre bredder og marger')}</summary>
            <div className={s.fields}>
              {field('containers', 'text', t('Tekstbredde'), base.containers?.text ?? DEFAULT_CONTAINERS.text)}
              {field('containers', 'content', t('Innholdsbredde'), base.containers?.content ?? DEFAULT_CONTAINERS.content)}
              {field('containers', 'wide', t('Bred'), base.containers?.wide ?? DEFAULT_CONTAINERS.wide)}
              {field('containers', 'gutter', t('Sidemarg'), base.containers?.gutter ?? DEFAULT_CONTAINERS.gutter, t('Fra nettbrett og opp.'))}
              {field('containers', 'gutterMobile', t('Sidemarg på mobil'), base.containers?.gutterMobile ?? DEFAULT_CONTAINERS.gutterMobile)}
              <Choice
                label={t('Toppen av siden')}
                value={valueAt(draft, ['header', 'layout'])}
                inherited={t('Standard: {value}', { value: t(HEADER_LABELS[base.header?.layout ?? 'bar']) })}
                options={HEADER_LAYOUTS.map((v) => ({ value: v, label: t(HEADER_LABELS[v]) }))}
                onChange={(v) => set(['header', 'layout'], v)}
              />
              <Choice
                label={t('Bevegelse')}
                value={valueAt(draft, ['motion'])}
                inherited={t('Standard: {value}', { value: t(MOTION_LABELS[base.motion ?? 'none']) })}
                options={MOTIONS.map((v) => ({ value: v, label: t(MOTION_LABELS[v]) }))}
                onChange={(v) => set(['motion'], v)}
              />
            </div>
          </details>
        )}
        <Notes label={t('Notater om layout')} value={notes?.layout} onChange={(v) => setNote('layout', v)} disabled={!canEdit} />
      </section>

      <section id="komponenter" className={s.section} aria-labelledby="dg-komponenter">
        <h2 id="dg-komponenter">{t('Komponenter')}</h2>
        <p className={s.lede}>{t('Knapper, kort og lenker slik nettstedet tegner dem.')}</p>
        <div className={s.components}>
          <div className={s.demo}>
            <strong>{t('Knapper')}</strong>
            <div className={s.demoStage} style={{ background: theme.colors.background }}>
              {(['primary', 'secondary'] as const).map((kind) => (
                <span
                  key={kind}
                  className={s.siteButton}
                  style={{
                    padding: `${m.button.paddingY} ${m.button.paddingX}`,
                    borderRadius: theme.radius.button,
                    borderWidth: m.button.borderWidth,
                    fontWeight: m.button.weight,
                    textTransform: m.button.transform,
                    fontFamily: FONT_STACK.text,
                    background: kind === 'primary' ? theme.colors.brand : 'transparent',
                    borderColor: kind === 'primary' ? theme.colors.brand : theme.colors.ink,
                    color: kind === 'primary' ? '#ffffff' : theme.colors.ink,
                  }}
                >
                  {t(kind === 'primary' ? 'Ta kontakt' : 'Les mer')}
                </span>
              ))}
            </div>
            {canEdit && (
              <details className={s.edit}>
                <summary>{t('Endre knappene')}</summary>
                <div className={s.fields}>
                  {field('button', 'paddingX', t('Luft på sidene'), b.paddingX ?? DEFAULT_BUTTON.paddingX)}
                  {field('button', 'paddingY', t('Luft over og under'), b.paddingY ?? DEFAULT_BUTTON.paddingY)}
                  {field('button', 'borderWidth', t('Kantlinje'), b.borderWidth ?? DEFAULT_BUTTON.borderWidth)}
                  {field('button', 'weight', t('Tykkelse'), b.weight ?? DEFAULT_BUTTON.weight, undefined, true)}
                  {field('radius', 'button', t('Hjørner'), base.radius.button)}
                  <Choice
                    label={t('Bokstaver')}
                    value={valueAt(draft, ['button', 'transform'])}
                    inherited={t('Standard: {value}', { value: t(TRANSFORM_LABELS[b.transform ?? 'none']) })}
                    options={TRANSFORMS.map((v) => ({ value: v, label: t(TRANSFORM_LABELS[v]) }))}
                    onChange={(v) => set(['button', 'transform'], v)}
                  />
                </div>
              </details>
            )}
          </div>

          <div className={s.demo}>
            <strong>{t('Kort')}</strong>
            <div className={s.demoStage} style={{ background: theme.colors.muted }}>
              <div
                className={s.siteCard}
                style={{ borderRadius: m.card.radius, boxShadow: SHADOWS[m.card.shadow as keyof typeof SHADOWS] ?? 'none', border: px(m.card.borderWidth) ? `${m.card.borderWidth} solid rgb(0 0 0 / 0.1)` : 'none', background: theme.colors.background }}
              >
                <div style={{ background: theme.colors.tint }} />
                <p style={{ fontFamily: FONT_STACK.text, color: theme.colors.ink }}>{t('Et kort med bilde og tittel')}</p>
              </div>
            </div>
            {canEdit && (
              <details className={s.edit}>
                <summary>{t('Endre kortene')}</summary>
                <div className={s.fields}>
                  {field('card', 'radius', t('Hjørner'), c.radius ?? base.radius.card)}
                  {field('card', 'borderWidth', t('Kantlinje'), c.borderWidth ?? '0px')}
                  {field('radius', 'card', t('Hjørner på bilder'), base.radius.card)}
                  <Choice
                    label={t('Skygge')}
                    value={valueAt(draft, ['card', 'shadow'])}
                    inherited={t('Standard: {value}', { value: t(SHADOW_LABELS[c.shadow ?? 'none']) })}
                    options={SHADOW_KEYS.map((v) => ({ value: v, label: t(SHADOW_LABELS[v]) }))}
                    onChange={(v) => set(['card', 'shadow'], v)}
                  />
                </div>
              </details>
            )}
          </div>

          <div className={s.demo}>
            <strong>{t('Lenker i løpende tekst')}</strong>
            <div className={s.demoStage} style={{ background: theme.colors.background }}>
              <p style={{ margin: 0, fontFamily: FONT_STACK.text, color: theme.colors.ink }}>
                {t('Les mer om')}{' '}
                <span style={{ color: m.link.color === 'text' ? 'inherit' : theme.colors.brandText, textDecoration: m.link.underline ? 'underline' : 'none' }}>{t('det vi gjør')}</span>.
              </p>
            </div>
            {canEdit && (
              <details className={s.edit}>
                <summary>{t('Endre lenkene')}</summary>
                <div className={s.fields}>
                  <Choice
                    label={t('Strek under')}
                    value={valueAt(draft, ['link', 'underline'])}
                    inherited={t('Standard: {value}', { value: t(UNDERLINE_LABELS[base.link?.underline === false ? 'no' : 'yes']) })}
                    options={(['yes', 'no'] as const).map((v) => ({ value: v, label: t(UNDERLINE_LABELS[v]) }))}
                    onChange={(v) => set(['link', 'underline'], v)}
                  />
                  <Choice
                    label={t('Farge')}
                    value={valueAt(draft, ['link', 'color'])}
                    inherited={t('Standard: {value}', { value: t(LINK_COLOR_LABELS[base.link?.color ?? 'brand']) })}
                    options={(['brand', 'text'] as const).map((v) => ({ value: v, label: t(LINK_COLOR_LABELS[v]) }))}
                    onChange={(v) => set(['link', 'color'], v)}
                  />
                </div>
              </details>
            )}
          </div>
        </div>
        <Notes label={t('Notater om komponentene')} value={notes?.components} onChange={(v) => setNote('components', v)} disabled={!canEdit} />
      </section>
    </>
  )
}
