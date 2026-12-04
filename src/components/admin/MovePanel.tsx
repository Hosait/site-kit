'use client'

import { Button, useConfig } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import type { Item } from '@/lib/move/checklist'
import { mailtoHref, type DnsMail } from '@/lib/move/mail'

type View = {
  checkedAt: string | null
  items: Item[]
  open: number
  total: number
  dns: { nameservers: string[]; provider: { name: string; site: string } | null; soaContact: string | null; registrar: { name: string; email?: string } | null; problems: string[] } | null
  mail: { nb: DnsMail; en: DnsMail } | null
}

const MARK: Record<Item['status'], { sign: string; color: string; label: string }> = {
  ok: { sign: '✓', color: 'var(--theme-success-500)', label: 'I orden' },
  todo: { sign: '○', color: 'var(--theme-elevation-500)', label: 'Gjenstår' },
  warn: { sign: '!', color: 'var(--theme-warning-500)', label: 'Se på dette' },
  unknown: { sign: '?', color: 'var(--theme-elevation-400)', label: 'Ikke kjent ennå' },
}
const box = { border: '1px solid var(--theme-elevation-150)', borderRadius: 4, padding: 'var(--base)', marginBottom: 'calc(var(--base) * 1.5)' }

/**
 * The top of «Flytteliste»: what the DNS says (who runs it, the checks before and after the
 * switch) and the mail to the DNS admin, to copy or open in the user's own mail program.
 */
export function MovePanel() {
  const { t, language } = useAdminText()
  const { config } = useConfig()
  const url = `${config.routes.api}/globals/move-checklist/check`
  const [view, setView] = useState<View | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lang, setLang] = useState<'nb' | 'en'>(language === 'en' ? 'en' : 'nb')
  const [copied, setCopied] = useState(false)

  const load = useCallback(async (method: 'GET' | 'POST') => {
    setError(null)
    const res = await fetch(url, { method, credentials: 'same-origin' })
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
    if (!res.ok) setError(body.error ?? `HTTP ${res.status}`)
    else setView(body)
  }, [url])

  // Reads the last check on opening (after the first render, as SeedPanelClient does).
  useEffect(() => {
    const first = setTimeout(() => void load('GET'), 0)
    return () => clearTimeout(first)
  }, [load])

  const run = async () => {
    setBusy(true)
    await load('POST')
    setBusy(false)
  }
  const mail = view?.mail?.[lang]
  const copy = async () => {
    if (!mail) return
    await navigator.clipboard.writeText(`${mail.subject}\n\n${mail.body}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  const group = (phase: Item['phase'], title: string) => (
    <>
      <h4 style={{ margin: 'var(--base) 0 calc(var(--base) / 2)' }}>{title}</h4>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {view?.items.filter((i) => i.phase === phase).map((i) => (
          <li key={i.id} style={{ display: 'flex', gap: 'calc(var(--base) / 2)', padding: '4px 0' }}>
            <span role="img" aria-label={t(MARK[i.status].label)} title={t(MARK[i.status].label)} style={{ color: MARK[i.status].color, fontWeight: 700, width: '1.25em', flex: 'none' }}>{MARK[i.status].sign}</span>
            <span>{i.text}{i.detail && <span style={{ color: 'var(--theme-elevation-600)' }}> · {i.detail}</span>}</span>
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <div>
      <div style={box}>
        <h3 style={{ marginTop: 0 }}>{t('Domenet')}</h3>
        <p style={{ margin: 0 }}>
          {view?.checkedAt ? t('Sist sjekket {time}. {open} av {total} punkter gjenstår.', { time: new Date(view.checkedAt).toLocaleString(language === 'en' ? 'en-GB' : 'nb-NO'), open: view.open, total: view.total }) : t('Ikke sjekket ennå. Skriv inn domenet nedenfor, lagre og sjekk.')}
        </p>
        {view?.dns && (
          <ul style={{ margin: 'calc(var(--base) / 2) 0 0', paddingLeft: '1.2em' }}>
            <li>{t('DNS styres av')}: {view.dns.provider ? <a href={view.dns.provider.site} target="_blank" rel="noreferrer">{view.dns.provider.name}</a> : view.dns.nameservers.join(', ') || t('ingen navnetjenere funnet')}</li>
            {view.dns.soaContact && <li>{t('Kontakt for sonen')}: {view.dns.soaContact}</li>}
            {view.dns.registrar && <li>{t('Registrar')}: {view.dns.registrar.name}{view.dns.registrar.email ? ` · ${view.dns.registrar.email}` : ''}</li>}
            {view.dns.problems.map((p) => <li key={p} style={{ color: 'var(--theme-warning-500)' }}>{p}</li>)}
          </ul>
        )}
        {view && group('before', t('Før byttet'))}
        {view && group('after', t('Etter byttet'))}
        <div style={{ marginTop: 'var(--base)' }}>
          <Button buttonStyle="secondary" disabled={busy} onClick={run}>{busy ? t('Sjekker …') : t('Sjekk DNS nå')}</Button>
        </div>
        {error && <p role="alert" style={{ color: 'var(--theme-error-500)' }}>{error}</p>}
      </div>
      {mail && (
        <div style={box}>
          <h3 style={{ marginTop: 0 }}>{t('E-post til den som styrer DNS')}</h3>
          <p style={{ marginTop: 0 }}>{t('Kontroller teksten, og send den selv. Lagre først hvis du har endret verdiene, datoen eller kontaktpersonen nedenfor.')}</p>
          <div role="group" aria-label={t('Språk')} style={{ display: 'flex', gap: 'calc(var(--base) / 2)', marginBottom: 'calc(var(--base) / 2)' }}>
            <Button buttonStyle={lang === 'nb' ? 'primary' : 'secondary'} size="small" onClick={() => setLang('nb')}>Norsk</Button>
            <Button buttonStyle={lang === 'en' ? 'primary' : 'secondary'} size="small" onClick={() => setLang('en')}>English</Button>
          </div>
          <p style={{ margin: '0 0 4px' }}><strong>{t('Til')}:</strong> {mail.to ?? t('den som har tilgang til DNS-kontoen')}</p>
          <p style={{ margin: '0 0 4px' }}><strong>{t('Emne')}:</strong> {mail.subject}</p>
          <pre style={{ whiteSpace: 'pre-wrap', background: 'var(--theme-elevation-50)', padding: 'var(--base)', borderRadius: 4, fontSize: 13, maxHeight: 420, overflow: 'auto' }}>{mail.body}</pre>
          <div style={{ display: 'flex', gap: 'var(--base)', flexWrap: 'wrap' }}>
            <Button buttonStyle="secondary" onClick={copy}>{copied ? t('Kopiert') : t('Kopier e-posten')}</Button>
            <Button buttonStyle="secondary" el="anchor" url={mailtoHref(mail)}>{t('Åpne i e-postprogrammet')}</Button>
          </div>
        </div>
      )}
    </div>
  )
}
