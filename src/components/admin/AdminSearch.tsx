'use client'

import { useConfig, useLocale } from '@payloadcms/ui'
import Link from 'next/link'
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import type { AdminHit } from '@/lib/search/admin'

// The marks around matched words in a snippet, as src/lib/search/query.ts writes them.
const HL_START = '⟦'
const HL_END = '⟧'

const COLLECTION = { page: 'pages', article: 'articles', document: 'documents', person: 'people' } as const

/** The snippet with the matched words marked. */
function Snippet({ text }: { text: string }) {
  const parts = text.split(new RegExp(`(${HL_START}[^${HL_END}]*${HL_END})`))
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith(HL_START) ? <mark key={i}>{part.slice(1, -1)}</mark> : <span key={i}>{part}</span>,
      )}
    </>
  )
}

/**
 * «Søk» in the admin's top bar: find a page, article, person or document by its title or its text
 * and open it for editing. Ctrl/⌘ K opens it from anywhere in the admin.
 */
export function AdminSearch() {
  const { t } = useAdminText()
  const { config } = useConfig()
  const { code: locale } = useLocale()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<AdminHit[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const admin = config.routes.admin
  const api = config.routes.api

  const close = useCallback((refocus = true) => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }, [])

  // Ctrl/⌘ K opens the search, caught before the document form's own key handlers stop it; not in
  // rich text, where it adds a link. Esc and a click outside close it.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k' || (e.target as HTMLElement | null)?.isContentEditable) return
      e.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (!panel.current?.contains(target) && !button.current?.contains(target)) close(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, close])

  // Searches 200 ms after the last key; an older answer never replaces a newer one.
  useEffect(() => {
    const query = q.trim()
    if (query.length < 2) return
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      setBusy(true)
      try {
        const res = await fetch(`${api}/admin-search?q=${encodeURIComponent(query)}&locale=${encodeURIComponent(locale)}`, {
          credentials: 'same-origin',
          signal: ctrl.signal,
        })
        const body = (await res.json()) as { hits?: AdminHit[]; error?: string }
        if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`)
        setHits(body.hits ?? [])
        setError(null)
      } catch (err) {
        if (!ctrl.signal.aborted) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!ctrl.signal.aborted) setBusy(false)
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q, locale, api])

  // Arrow keys move between the input and the results; Esc closes.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const items = [input.current, ...(panel.current?.querySelectorAll<HTMLAnchorElement>('a[data-hit]') ?? [])].filter(Boolean) as HTMLElement[]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const next = e.key === 'ArrowDown' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1)
    e.preventDefault()
    items[next]?.focus()
  }

  // Under two characters nothing is searched, and earlier results are not shown.
  const shown = q.trim().length >= 2 ? hits : null
  const failed = q.trim().length >= 2 ? error : null
  const kindLabel = { page: t('Side'), article: t('Artikkel'), person: t('Person'), document: t('Dokument') }
  const status = busy ? t('Søker …') : failed ? t('Søket virket ikke ({error}).', { error: failed }) : shown === null ? '' : shown.length ? t('{n} treff', { n: shown.length }) : t('Ingen treff for «{q}».', { q: q.trim() })

  return (
    <div style={{ position: 'relative' }}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined}
        aria-label={t('Søk')}
        title={t('Søk i innholdet (Ctrl K)')}
        onClick={() => (open ? close() : setOpen(true))}
        style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', minHeight: 44, minWidth: 44, padding: '0 0.75rem', background: 'none', border: '1px solid var(--theme-elevation-150)', borderRadius: 'var(--style-radius-s)', color: 'var(--theme-text)', font: 'inherit', cursor: 'pointer' }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="admin-action__label">{t('Søk')}</span>
      </button>
      {open && (
        <div
          ref={panel}
          id={`${id}-panel`}
          role="dialog"
          aria-label={t('Søk i innholdet')}
          onKeyDown={onKeyDown}
          style={{ position: 'fixed', top: 'calc(var(--app-header-height, 3.5rem) + 0.25rem)', right: '1rem', width: 'min(36rem, calc(100vw - 2rem))', maxHeight: 'min(70vh, 40rem)', overflow: 'auto', zIndex: 100, background: 'var(--theme-elevation-0)', border: '1px solid var(--theme-elevation-150)', borderRadius: 'var(--style-radius-m)', boxShadow: '0 8px 30px rgb(0 0 0 / 0.18)', padding: '0.75rem', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
        >
          <label htmlFor={`${id}-q`} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
            {t('Søk i innholdet')}
          </label>
          <input
            ref={input}
            id={`${id}-q`}
            type="search"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('Sider, artikler, personer, dokumenter …')}
            style={{ width: '100%', minHeight: 44, padding: '0 0.75rem', font: 'inherit', color: 'var(--theme-text)', background: 'var(--theme-input-bg, var(--theme-elevation-0))', border: '1px solid var(--theme-elevation-250)', borderRadius: 'var(--style-radius-s)' }}
          />
          <p role="status" style={{ margin: '0.5rem 0 0', fontSize: '0.8125rem', color: 'var(--theme-elevation-600)', minHeight: '1.2em' }}>
            {status}
          </p>
          {shown && shown.length > 0 && (
            <ul style={{ listStyle: 'none', margin: '0.25rem 0 0', padding: 0 }}>
              {shown.map((h) => (
                <li key={`${h.kind}:${h.id}`}>
                  <Link
                    data-hit
                    href={h.kind === 'page' ? `${admin}/visual/pages/${h.id}` : `${admin}/collections/${COLLECTION[h.kind]}/${h.id}`}
                    onClick={() => close(false)}
                    style={{ display: 'block', minHeight: 44, padding: '0.5rem 0.625rem', borderRadius: 'var(--style-radius-s)', color: 'var(--theme-text)', textDecoration: 'none' }}
                    className="admin-search-hit"
                  >
                    <span style={{ fontSize: '0.75rem', color: 'var(--theme-elevation-600)' }}>
                      <span style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {kindLabel[h.kind]}
                        {h.draft ? ` · ${t('Utkast')}` : ''}
                      </span>
                      {h.path ? ` · ${h.path}` : ''}
                    </span>
                    <span style={{ display: 'block', fontWeight: 600 }}>{h.title}</span>
                    {h.snippet && (
                      <span style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--theme-elevation-700)' }}>
                        <Snippet text={h.snippet} />
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <style>{'.admin-search-hit:hover,.admin-search-hit:focus-visible{background:var(--theme-elevation-100)}.admin-search-hit:focus-visible{outline:2px solid currentColor;outline-offset:-2px}'}</style>
        </div>
      )}
    </div>
  )
}
