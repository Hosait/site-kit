'use client'

import { Button, useConfig } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { KEY_DAYS } from '@/lib/mcp/limits'
import { MCP_ENABLED } from '@/lib/sites'

const box = { border: '1px solid var(--theme-elevation-150)', borderRadius: 4, padding: 'var(--base)', marginBottom: 'calc(var(--base) * 1.5)' }
const code = { whiteSpace: 'pre-wrap' as const, wordBreak: 'break-all' as const, background: 'var(--theme-elevation-50)', padding: 'calc(var(--base) / 2)', borderRadius: 4, fontSize: 13, margin: '4px 0 var(--base)' }

/** How each AI tool is told about the site MCP, with the key filled in. */
function connect(url: string, name: string, key: string) {
  return [
    { tool: 'Claude Code', text: `claude mcp add --transport http ${name} ${url} --header "Authorization: Bearer ${key}"` },
    { tool: 'Cursor (.cursor/mcp.json)', text: JSON.stringify({ mcpServers: { [name]: { url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2) },
    { tool: 'Codex (~/.codex/config.toml)', text: `[mcp_servers.${name}]\nurl = "${url}"\nbearer_token_env_var = "SITE_MCP_KEY"\n\n# export SITE_MCP_KEY=${key}` },
  ]
}

/**
 * Above the list of «Nøkler for AI-verktøy»: makes a personal key for the site MCP, shows it once,
 * and shows how to connect Claude Code, Cursor and Codex with it.
 */
export function AiKeyPanel() {
  const { t } = useAdminText()
  const { config } = useConfig()
  const router = useRouter()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [made, setMade] = useState<{ key: string; expiresAt: string } | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  if (!MCP_ENABLED)
    return (
      <div style={box}>
        <p style={{ margin: 0 }}>{t('AI-verktøy er ikke slått på for dette nettstedet. Det slås på med mcp.enabled i site/config.ts.')}</p>
      </div>
    )

  const url = typeof window === 'undefined' ? '/api/mcp' : `${window.location.origin}${config.routes.api}/mcp`
  const short = typeof window === 'undefined' ? 'site' : window.location.hostname.split('.')[0].replace(/[^a-z0-9-]/gi, '') || 'site'

  const make = async () => {
    setBusy(true)
    setError(null)
    const res = await fetch(`${config.routes.api}/ai-keys/new`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
    setBusy(false)
    if (!res.ok) return setError(t(body.error ?? `HTTP ${res.status}`))
    setMade({ key: body.key, expiresAt: body.expiresAt })
    setName('')
    router.refresh()
  }
  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <div style={box}>
      <h3 style={{ marginTop: 0 }}>{t('Ny nøkkel')}</h3>
      <p style={{ marginTop: 0 }}>
        {t('Med en nøkkel kan ditt eget AI-verktøy (Claude Code, Codex, Cursor …) lese nettstedet og lagre utkast som deg. Det kan ikke publisere: en person godkjenner og publiserer. Nøkkelen virker i {days} dager.', { days: KEY_DAYS })}
      </p>
      <div style={{ display: 'flex', gap: 'var(--base)', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 260px' }}>
          {t('Navn på nøkkelen')}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={t('For eksempel «Claude Code på jobbmaskinen»')} style={{ minHeight: 44, padding: '0 12px' }} />
        </label>
        <Button buttonStyle="primary" disabled={busy || !name.trim()} onClick={make}>{busy ? t('Lager …') : t('Lag nøkkel')}</Button>
      </div>
      {error && <p role="alert" style={{ color: 'var(--theme-error-500)' }}>{error}</p>}
      {made && (
        <div role="status" style={{ marginTop: 'var(--base)' }}>
          <p style={{ marginBottom: 4 }}><strong>{t('Kopier nøkkelen nå. Den vises ikke igjen.')}</strong></p>
          <pre style={code}>{made.key}</pre>
          <Button buttonStyle="secondary" size="small" onClick={() => copy('key', made.key)}>{copied === 'key' ? t('Kopiert') : t('Kopier nøkkelen')}</Button>
          <h4 style={{ margin: 'var(--base) 0 4px' }}>{t('Koble til AI-verktøyet')}</h4>
          <p style={{ marginTop: 0 }}>{t('Adressen er {url}. Lim inn det som passer verktøyet ditt:', { url })}</p>
          {connect(url, short, made.key).map((c) => (
            <div key={c.tool}>
              <strong>{c.tool}</strong>
              <pre style={code}>{c.text}</pre>
              <Button buttonStyle="secondary" size="small" onClick={() => copy(c.tool, c.text)}>{copied === c.tool ? t('Kopiert') : t('Kopier')}</Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
