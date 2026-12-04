'use client'

import { Button } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'

import { dbResultMessage, planStatusMessage, type PlanProgress } from './seed-panel-text'

type Progress = { running: boolean; total: number; done: number; failed: string[]; finishedAt?: string }

// Samme header som sjekkes i src/app/(frontend)/next/seed/[step]/route.ts.
const call = async (step: string, method: 'GET' | 'POST') => {
  const res = await fetch(`/next/seed/${step}`, { method, credentials: 'same-origin', headers: { 'x-site-seed': '1' } })
  const body = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))
  if (!res.ok && body.ok !== false) return { ok: false, error: `HTTP ${res.status}` }
  return body
}

export function SeedPanelClient() {
  const { t } = useAdminText()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [media, setMedia] = useState<Progress | null>(null)
  const [plan, setPlan] = useState<PlanProgress | null>(null)
  // Steg 2 finnes bare for den eldre SQL-seeden, som har kildene i seed/sources.json.
  const [sources, setSources] = useState(false)

  const refresh = useCallback(async () => {
    const body = await call('status', 'GET')
    if ('media' in body) setMedia(body.media)
    if ('plan' in body) setPlan(body.plan)
    if ('sources' in body) setSources(Boolean(body.sources))
  }, [])

  // Henter status ved åpning, og hvert 3. sekund mens innhold eller bilder legges inn.
  const running = Boolean(media?.running || plan?.running)
  useEffect(() => {
    const first = setTimeout(refresh, 0)
    if (!running) return () => clearTimeout(first)
    const timer = setInterval(refresh, 3000)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [running, refresh])

  // «Erstatt alt» deletes everything first; «Oppdater innhold» writes only what changed since the last import.
  const seedDb = async (mode: 'replace' | 'sync') => {
    const ok =
      mode === 'replace'
        ? window.confirm(t('Dette erstatter alt innhold (sider, artikler, personer, dokumenter, bilder, skjemaer og innsendinger) med testinnholdet. Innsendingene kan ikke hentes tilbake. Brukere berøres ikke. Fortsette?'))
        : window.confirm(t('Dette gjør sidene, artiklene, bildene og skjemaene like testinnholdet. Det som ikke er endret siden forrige import, blir stående. Endringer gjort i admin blir erstattet, og innhold som er laget i admin, blir slettet. Innsendinger og brukere berøres ikke. Fortsette?'))
    if (ok) await runDb(mode)
  }

  // On a site with content, «Erstatt alt» wipes it: the admin types a word to confirm, a click on «OK» is too easy.
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState('')
  const word = t('ERSTATT')
  const closeConfirm = () => {
    setConfirming(false)
    setTyped('')
  }

  const runDb = async (mode: 'replace' | 'sync') => {
    closeConfirm()
    setBusy(true)
    setMessage(mode === 'replace' ? t('Legger inn innhold …') : t('Oppdaterer innhold …'))
    const body = await call(`db?${mode}=1`, 'POST')
    setBusy(false)
    setMessage(dbResultMessage(body, t))
    await refresh()
  }

  const seedMedia = async () => {
    setBusy(true)
    const body = await call('media', 'POST')
    setBusy(false)
    if (!body.ok) setMessage(t('Feil: {error}', { error: t(body.error ?? '') }))
    else setMessage(null)
    await refresh()
  }

  const pct = media && media.total ? Math.round((media.done / media.total) * 100) : 0
  const planText = planStatusMessage(plan, t)

  return (
    <div style={{ border: '1px solid var(--theme-elevation-150)', borderRadius: 4, padding: 'var(--base)', marginBottom: 'calc(var(--base) * 2)' }}>
      <h3 style={{ marginTop: 0 }}>{t('Testinnhold')}</h3>
      <p>
        {t(
          'Fyller denne installasjonen med innholdet i seed/. «Oppdater innhold» skriver bare det som er endret siden forrige gang og beholder innsendingene. «Erstatt alt» erstatter alt innhold, også skjemaer og innsendinger. Brukere berøres ikke.',
        )}
      </p>
      <div style={{ display: 'flex', gap: 'var(--base)', flexWrap: 'wrap' }}>
        {!sources && (
          <Button buttonStyle="primary" disabled={busy || running} onClick={() => seedDb('sync')}>
            {t('Oppdater innhold')}
          </Button>
        )}
        <Button buttonStyle="secondary" disabled={busy || running || confirming} onClick={() => (sources ? seedDb('replace') : setConfirming(true))}>
          {sources ? t('1. Legg inn innhold') : t('Erstatt alt')}
        </Button>
        {sources && (
          <Button buttonStyle="secondary" disabled={busy || running} onClick={seedMedia}>
            {t('2. Hent bilder og dokumenter')}
          </Button>
        )}
      </div>
      {confirming && (
        <div role="group" aria-label={t('Erstatt alt')} style={{ marginTop: 'var(--base)' }}>
          <p>{t('Dette erstatter alt innhold (sider, artikler, personer, dokumenter, bilder, skjemaer og innsendinger) med testinnholdet. Innsendingene kan ikke hentes tilbake. Brukere berøres ikke.')}</p>
          <label htmlFor="seed-replace-confirm" style={{ display: 'block' }}>
            {t('Skriv {word} for å bekrefte', { word })}
          </label>
          <div style={{ display: 'flex', gap: 'var(--base)', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              id="seed-replace-confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoFocus
              style={{ minHeight: 44, padding: '0 calc(var(--base) / 2)' }}
            />
            <Button buttonStyle="error" disabled={busy || typed.trim() !== word} onClick={() => runDb('replace')}>
              {t('Erstatt alt innhold')}
            </Button>
            <Button buttonStyle="secondary" onClick={closeConfirm}>
              {t('Avbryt')}
            </Button>
          </div>
        </div>
      )}
      {message && !plan?.running && <p role="status">{message}</p>}
      {planText && (
        <div role="status">
          <p>{planText}</p>
          {plan?.running && <progress max={plan.total || 1} value={plan.done} style={{ width: '100%' }} />}
        </div>
      )}
      {media && (
        <div role="status">
          <p>
            {t('Bilder og dokumenter: {done} av {total} ({pct} %)', { done: media.done, total: media.total, pct })}
            {media.running ? t(' – pågår, tar ca. 15 minutter. Du kan lukke siden.') : media.finishedAt ? t(' – ferdig.') : ''}
          </p>
          <progress max={media.total || 1} value={media.done} style={{ width: '100%' }} />
          {media.failed.length > 0 && (
            <details>
              <summary>{t('{n} feilet', { n: media.failed.length })}</summary>
              <ul>
                {media.failed.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
