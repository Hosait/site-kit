'use client'
import { ChevronLeft, Monitor, Palette, Redo2, Smartphone, Sparkles, Undo2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { applyText, historyOf, moveItem, pushHistory, redo, undo, type History, type TextLeaf } from '@/lib/visual-editor/leaves'
import { newBlock, sampleFor, withNewIds } from '@/lib/visual-editor/presets'
import { normalizeLayout, setAt, type EditorConfig, type Path } from '@/lib/visual-editor/schema'

import type { Theme } from '@/lib/theme'
import type { Family } from '@/lib/theme-tokens'
import { rolesThatEdit, rolesThatPublish, rolesThatReview } from '@/lib/editorial/roles'
import { availableActions, stateOf, WORKFLOW_LABELS, type WorkflowState } from '@/lib/editorial/workflow'
import { AddToRelease } from '@/components/admin/releases/AddToRelease'

import { listPresets, loadPage, publish, saveDraft, saveEditorMode, submitForReview, uploadMedia, type Block, type Preset } from './api'
import { Frame, type Drag } from './Frame'
import { Inspector, type Swatch } from './Inspector'
import { Sidebar } from './Sidebar'
import { StylePanel } from './StylePanel'
import { AiPanel } from './AiPanel'
import { CommentsPanel } from './CommentsPanel'
import { ReviewPanel } from './ReviewPanel'
import { useComments } from './useComments'
import { STATUS_TEXT, type Status } from './status'
import s from './editor.module.css'
import p from './panels.module.css'

export type { Swatch }

type Props = {
  id: number
  site: string
  /** The user's role (Users.role): who may edit, publish and send for approval. */
  role: string
  locale: string
  config: EditorConfig
  previewSrc: string
  formHref: string
  listHref: string
  swatches: Swatch[]
  titles: Record<string, string>
  userId: number | string
  /** Users.simpleMode: Enkel (fewer settings) or Avansert. It changes the panels, never the page. */
  simpleMode: boolean
  /** May change «Utseende for nettstedet»; then the «Stil» panel shows. */
  canStyle: boolean
  baseTheme: Theme
  fontSlots: Family[]
  appearanceHref: string
  /** «Beskriv endringen» (AI), when the site has it on: who gets the page text. */
  ai: { provider: string } | null
  /** `?section=` (a pencil on the live page): the section selected when the editor opens. */
  initialSection?: number | null
}

const MOBILE_WIDTH = 390

export function VisualEditor(props: Props) {
  const { t } = useAdminText()
  const { id, site, role, locale, config, previewSrc, formHref, listHref, swatches, titles } = props
  const [hist, setHistState] = useState<History<Block[]>>(historyOf([]))
  const histRef = useRef(hist)
  const [title, setTitle] = useState('')
  const titleRef = useRef('')
  const [selected, setSelected] = useState<number | null>(props.initialSection ?? null)
  const [mobile, setMobile] = useState(false)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  const [refreshToken, setRefreshToken] = useState(0)
  const [stale, setStale] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [focusImage, setFocusImage] = useState<Path | null>(null)
  const [presets, setPresets] = useState<Preset[]>([])
  const [workflow, setWorkflow] = useState<WorkflowState>('draft')
  const [simple, setSimple] = useState(props.simpleMode)
  const [styleOpen, setStyleOpen] = useState(false)
  const [styleSeen, setStyleSeen] = useState(false)
  // «Beskriv endringen»: null until first opened, then shown or hidden (it keeps its suggestion).
  const [aiOpen, setAiOpen] = useState<boolean | null>(null)
  const [styleKey, setStyleKey] = useState(0)
  const canEdit = rolesThatEdit(role)
  const canPublish = rolesThatPublish(role)
  const canSubmit = canEdit && availableActions(workflow, { edit: canEdit, review: false }).includes('submit')
  const titleId = useId()

  // Nothing may change or save before the page's own data has loaded, or an early change would
  // save a layout without the sections the page already has.
  const loaded = useRef(false)
  const [ready, setReady] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const inflight = useRef<Promise<void> | null>(null)
  const queued = useRef(false)
  const needsRefresh = useRef(false)
  const layout = hist.present
  const comments = useComments(id, layout)

  const setHistory = (h: History<Block[]>) => {
    histRef.current = h
    setHistState(h)
  }

  useEffect(() => {
    // Saved sections are optional: an older database or no access just leaves the list empty.
    listPresets(site, locale)
      .then(setPresets)
      .catch(() => setPresets([]))
    loadPage(id, locale)
      .then((doc) => {
        setHistory(historyOf(doc.layout ?? []))
        loaded.current = true
        setReady(true)
        titleRef.current = doc.title ?? ''
        setTitle(titleRef.current)
        setIsPublished(doc._status === 'published')
        setWorkflow(stateOf(doc.workflow))
        setStatus('idle')
      })
      .catch((e: Error) => {
        setError(e.message)
        setStatus('error')
      })
  }, [id, site, locale])

  function flush() {
    window.clearTimeout(timer.current)
    timer.current = undefined
    if (inflight.current) {
      queued.current = true
      return
    }
    const refresh = needsRefresh.current
    needsRefresh.current = false
    setStatus('saving')
    inflight.current = saveDraft(id, locale, { title: titleRef.current, layout: normalizeLayout(histRef.current.present, config) })
      .then(({ doc }) => {
        // An edit sends a page in review back to draft (src/lib/editorial/workflow.ts).
        setWorkflow(stateOf(doc?.workflow))
        setStatus('saved')
        setError('')
        if (refresh) setRefreshToken((t) => t + 1)
      })
      .catch((e: Error) => {
        needsRefresh.current ||= refresh
        setError(e.message)
        setStatus('error')
      })
      .finally(() => {
        inflight.current = null
        if (queued.current) {
          queued.current = false
          flush()
        } else if (!needsRefresh.current) setStale(false)
      })
  }

  /** Text typed on the page is already shown, so it saves without refreshing the preview. */
  function schedule(opts: { refresh: boolean; delay?: number }) {
    if (!loaded.current || !canEdit) return
    if (opts.refresh) {
      needsRefresh.current = true
      setStale(true)
    }
    setIsPublished(false)
    setStatus('dirty')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, opts.delay ?? (opts.refresh ? 150 : 400))
  }

  const lastTyping = useRef(0)
  type ChangeOpts = { refresh?: boolean; delay?: number; typing?: boolean }
  const change = (next: Block[], opts: ChangeOpts = {}) => {
    if (!loaded.current || !canEdit) return
    // Typing in the settings panel is one undo step per pause, not one per key.
    const coalesce = opts.typing && Date.now() - lastTyping.current < 1500 && histRef.current.past.length > 0
    lastTyping.current = opts.typing ? Date.now() : 0
    setHistory(coalesce ? { ...histRef.current, present: next, future: [] } : pushHistory(histRef.current, next))
    schedule({ refresh: opts.refresh ?? true, delay: opts.delay })
  }
  const updateBlock = (i: number, next: Block, opts: ChangeOpts = {}) =>
    change(histRef.current.present.map((b, n) => (n === i ? next : b)), opts)

  const doUndo = () => {
    if (!histRef.current.past.length) return
    setHistory(undo(histRef.current))
    schedule({ refresh: true })
  }
  const doRedo = () => {
    if (!histRef.current.future.length) return
    setHistory(redo(histRef.current))
    schedule({ refresh: true })
  }

  const insertAt = (block: Block, index: number) => {
    const cur = histRef.current.present
    change([...cur.slice(0, index), block, ...cur.slice(index)])
    setSelected(index)
  }
  const addAt = (slug: string, index: number) => insertAt(newBlock(slug, config, sampleFor(locale)) as Block, index)
  const moveTo = (from: number, to: number) => {
    const next = moveItem(histRef.current.present, from, to)
    if (next === histRef.current.present) return
    change(next)
    setSelected(to > from ? to - 1 : to)
  }
  const duplicate = (i: number) => {
    const cur = histRef.current.present
    change([...cur.slice(0, i + 1), withNewIds(cur[i]), ...cur.slice(i + 1)])
    setSelected(i + 1)
  }
  const remove = (i: number) => {
    change(histRef.current.present.filter((_, n) => n !== i))
    setSelected(null)
  }
  const onText = (i: number, leaf: TextLeaf, text: string) => updateBlock(i, applyText(histRef.current.present[i], leaf, text), { refresh: false })
  const onImageFile = (i: number, path: Path, file: File) => {
    setStatus('uploading')
    uploadMedia(file, locale)
      .then((media) => updateBlock(i, setAt(histRef.current.present[i], path, media)))
      .catch((e: Error) => {
        setError(e.message)
        setStatus('error')
      })
  }

  /** Enkel or Avansert, saved on the user. Only the panels change; nothing on the page is saved. */
  const setMode = (next: boolean) => {
    if (next === simple) return
    setSimple(next)
    saveEditorMode(props.userId, next).catch((e: Error) => {
      setSimple(!next)
      setError(e.message)
      setStatus('error')
    })
  }

  const settle = async () => {
    if (timer.current) flush()
    while (inflight.current) await inflight.current
  }

  /** After «Beskriv endringen» saved a draft: the saved layout is one undo step; preview and «Stil» reload. */
  const afterAi = async ({ page, style }: { page: boolean; style: boolean }) => {
    if (page) change((await loadPage(id, locale)).layout ?? [])
    if (style) setStyleKey((k) => k + 1)
    if (style && !page) setRefreshToken((t) => t + 1)
  }

  /** Saves what is pending first, so the approval is for the text on the screen. */
  const doSubmit = async () => {
    if (!loaded.current) return
    await settle()
    setStatus('submitting')
    try {
      const res = await submitForReview(id)
      setWorkflow(stateOf(res.workflow))
      setStatus('submitted')
      setError('')
    } catch (e) {
      setError((e as Error).message)
      setStatus('error')
    }
  }

  const doPublish = async () => {
    if (!loaded.current) return
    window.clearTimeout(timer.current)
    if (inflight.current) await inflight.current
    setStatus('publishing')
    try {
      await publish(id, locale, { title: titleRef.current, layout: normalizeLayout(histRef.current.present, config) })
      needsRefresh.current = false
      setIsPublished(true)
      setStatus('published')
      setError('')
      setRefreshToken((t) => t + 1)
    } catch (e) {
      setError((e as Error).message)
      setStatus('error')
    }
  }

  // Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z when focus is in the editor (the frame handles its own keys).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable]')) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) doRedo()
        else doUndo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        doRedo()
      }
    }
    const onLeave = (e: BeforeUnloadEvent) => {
      if (timer.current || inflight.current) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onLeave)
    }
  })

  const sel = selected !== null && selected < layout.length ? selected : null
  const block = sel !== null ? layout[sel] : null
  const def = block ? config.blocks[block.blockType] : undefined
  const startDrag = (d: Drag) => window.setTimeout(() => setDrag(d), 0)

  return (
    <div className={s.root}>
      <header className={s.top}>
        <a href={listHref} className={s.back}>
          <ChevronLeft size={18} aria-hidden /> {t('Sider')}
        </a>
        <h1 className={s.title}>
          <span className={s.titleKicker}>{t('Visuell redigering')}</span>
          {title || t('Uten tittel')}
        </h1>
        {canEdit && <div className={s.tools} role="group" aria-label={t('Angre og gjør om')}>
          <button type="button" className={s.iconBtn} aria-label={t('Angre')} title={t('Angre (Ctrl/Cmd+Z)')} disabled={!hist.past.length} onClick={doUndo}>
            <Undo2 size={18} aria-hidden />
          </button>
          <button type="button" className={s.iconBtn} aria-label={t('Gjør om')} title={t('Gjør om (Shift+Ctrl/Cmd+Z)')} disabled={!hist.future.length} onClick={doRedo}>
            <Redo2 size={18} aria-hidden />
          </button>
        </div>}
        {canEdit && <div className={`${p.segments} ${s.modes}`} role="group" aria-label={t('Redigeringsmodus')}>
          <button type="button" aria-pressed={simple} title={t('Færre valg: utseende, bakgrunn og bilder. Sider åpnes her.')} onClick={() => setMode(true)}>
            {t('Enkel')}
          </button>
          <button type="button" aria-pressed={!simple} title={t('Alle innstillinger. Sider åpnes i skjemaet.')} onClick={() => setMode(false)}>
            {t('Avansert')}
          </button>
        </div>}
        <div className={`${s.tools} ${s.previewSize}`} role="group" aria-label={t('Forhåndsvis som')}>
          <button type="button" className={s.iconBtn} aria-pressed={!mobile} aria-label={t('Stor skjerm')} title={t('Stor skjerm')} onClick={() => setMobile(false)}>
            <Monitor size={18} aria-hidden />
          </button>
          <button type="button" className={s.iconBtn} aria-pressed={mobile} aria-label={t('Mobil')} title={t('Mobil')} onClick={() => setMobile(true)}>
            <Smartphone size={18} aria-hidden />
          </button>
        </div>
        <p className={s.status} role="status" data-status={status}>
          {status === 'error' ? `${t(STATUS_TEXT.error)}: ${t(error)}` : STATUS_TEXT[status] && t(STATUS_TEXT[status])}
          {status === 'idle' && (isPublished ? t('Publisert') : t('Utkast – ikke publisert'))}
          {workflow !== 'draft' && ` · ${t(WORKFLOW_LABELS[workflow])}`}
        </p>
        {ready && canEdit && <AddToRelease relationTo="pages" id={id} title={title} />}
        {props.canStyle && (
          <button
            type="button"
            className={s.btn}
            aria-pressed={styleOpen}
            onClick={() => {
              setStyleOpen(!styleOpen)
              setStyleSeen(true)
              setAiOpen((o) => o && false)
            }}
          >
            <Palette size={18} aria-hidden /> <span className={s.btnLabel}>{t('Stil')}</span>
          </button>
        )}
        {props.ai && canEdit && (
          <button type="button" className={s.btn} aria-pressed={Boolean(aiOpen)} onClick={() => (setAiOpen(!aiOpen), setStyleOpen(false))}>
            <Sparkles size={18} aria-hidden /> <span className={s.btnLabel}>{t('Beskriv endringen')}</span>
          </button>
        )}
        <a href={formHref} className={s.btn}>{t('Alle felt')}</a>
        {canSubmit && (
          <button type="button" className={canPublish ? s.btn : s.primary} onClick={doSubmit} disabled={!ready || status === 'submitting'}>
            {t('Send til godkjenning')}
          </button>
        )}
        {canPublish && (
          <button type="button" className={s.primary} onClick={doPublish} disabled={!ready || status === 'publishing'}>{t('Publiser')}</button>
        )}
      </header>

      <aside className={s.left} aria-label={t('Seksjoner')}>
        {!ready && <p className={s.hint}>{t('Henter siden …')}</p>}
        {ready && !canEdit && <ReviewPanel id={id} workflow={workflow} canReview={rolesThatReview(role)} onChange={setWorkflow} />}
        {ready && !canEdit && <CommentsPanel comments={comments} layout={layout} config={config} selected={sel} onSelect={setSelected} />}
        {ready && canEdit && <Sidebar
          config={config}
          locale={locale}
          layout={layout}
          selected={sel}
          onAdd={(slug) => addAt(slug, sel === null ? layout.length : sel + 1)}
          presets={presets}
          onAddPreset={(block) => insertAt(withNewIds(block), sel === null ? layout.length : sel + 1)}
          onSelect={setSelected}
          onMove={moveTo}
          onDragStart={startDrag}
          onDragEnd={() => setDrag(null)}
          site={site}
          titles={titles}
          onMenuSaved={() => setRefreshToken((n) => n + 1)} canPublish={canPublish}
          comments={comments}
        />}
      </aside>

      <main className={s.stage} aria-label={t('Forhåndsvisning')}>
        <Frame
          src={previewSrc}
          layout={layout}
          config={config}
          selected={sel}
          width={mobile ? MOBILE_WIDTH : null}
          refreshToken={refreshToken}
          stale={stale}
          readOnly={!canEdit}
          pins={comments.pins}
          drag={drag}
          onSelect={(i) => {
            setSelected(i)
            setFocusImage(null)
            setStyleOpen(false)
            setAiOpen((o) => o && false)
          }}
          onText={onText}
          onImage={(_, path) => setFocusImage(path)}
          onImageFile={onImageFile}
          onDrop={(index, d) => {
            setDrag(null)
            if (d.kind === 'new') addAt(d.slug, index)
            else if (d.kind === 'preset') insertAt(withNewIds(d.block), index)
            else moveTo(d.from, index)
          }}
          onDragStart={startDrag}
          onDragEnd={() => setDrag(null)}
          onMove={(i, dir) => moveTo(i, dir < 0 ? i - 1 : i + 2)}
          onDuplicate={duplicate}
          onRemove={remove}
          onUndo={doUndo}
          onRedo={doRedo}
          onFreeform={(i, item, place) => {
            const items = (histRef.current.present[i].items as Record<string, unknown>[] | undefined) ?? []
            updateBlock(i, { ...histRef.current.present[i], items: items.map((it, n) => (n === item ? { ...it, ...place } : it)) })
          }}
        />
      </main>

      <aside className={s.right} aria-label={styleOpen ? t('Stil') : aiOpen ? t('Beskriv endringen') : t('Innstillinger')}>
        {aiOpen !== null && props.ai && (
          <AiPanel hidden={!aiOpen} pageId={id} locale={locale} provider={props.ai.provider} settle={settle} current={() => histRef.current.present} onSaved={afterAi} onRestore={(before) => change(before)} />
        )}
        {styleSeen && (
          <div hidden={!styleOpen}>
            <StylePanel key={styleKey} open={styleOpen} base={props.baseTheme} fontSlots={props.fontSlots} appearanceHref={props.appearanceHref} onSaved={() => setRefreshToken((t) => t + 1)} />
          </div>
        )}
        {styleOpen || aiOpen ? null : block && def ? (
          <Inspector
            key={block.id ?? sel}
            block={block}
            def={def}
            swatches={swatches}
            ctx={{ config, locale, titles }}
            focusImage={focusImage}
            simple={simple}
            onAdvanced={() => setMode(false)}
            onChange={(next, opts) => updateBlock(sel!, next, opts?.typing ? { delay: 700, typing: true } : {})}
            onImageFile={(path, file) => onImageFile(sel!, path, file)}
          />
        ) : (
          <div className={p.inspector}>
            <h2 className={s.panelTitle}>{t('Siden')}</h2>
            <div className={s.field}>
              <label htmlFor={titleId}>{t('Sidetittel')}</label>
              <input
                id={titleId}
                type="text" readOnly={!canEdit}
                value={title}
                onChange={(e) => {
                  titleRef.current = e.target.value
                  setTitle(e.target.value)
                  schedule({ refresh: true, delay: 700 })
                }}
              />
            </div>
            {canEdit && <ul className={p.tips}>
              <li>{t('Klikk på en seksjon for å velge den, og på en tekst for å skrive rett på siden.')}</li>
              <li className={p.dragTip}>{t('Dra seksjoner fra biblioteket inn på siden, og flytt dem med håndtaket eller pilene.')}</li>
              <li className={p.dragTip}>{t('Slipp en bildefil oppå et bilde for å bytte det.')}</li>
              <li>{t('Endringer lagres som utkast. Besøkende ser dem først når du publiserer.')}</li>
            </ul>}
          </div>
        )}
      </aside>
    </div>
  )
}
