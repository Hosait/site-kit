'use client'
import { ArrowDown, ArrowUp, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { rowSummary } from '@/lib/row-summary'
import { galleryGroups, thumbSrc, variantsOf } from '@/lib/visual-editor/gallery'
import { sampleFor } from '@/lib/visual-editor/presets'
import type { EditorConfig } from '@/lib/visual-editor/schema'

import type { Block, Preset } from './api'
import { CommentsPanel } from './CommentsPanel'
import type { Drag } from './Frame'
import { MenuPanel } from './MenuPanel'
import type { Comments } from './useComments'
import s from './editor.module.css'
import p from './panels.module.css'

type Tab = 'outline' | 'add' | 'menu' | 'comments'

type Props = {
  config: EditorConfig
  /** The page's language, for the starting text of the layouts and looks offered. */
  locale: string
  layout: Block[]
  selected: number | null
  onAdd: (slug: string) => void
  /** Saved sections for this site; inserted as a copy. */
  presets: Preset[]
  onAddPreset: (block: Block) => void
  onSelect: (i: number) => void
  onMove: (from: number, to: number) => void
  onDragStart: (drag: Drag) => void
  onDragEnd: () => void
  site: string
  /** Titles for relationship pickers (the menu's page links). */
  titles: Record<string, string>
  /** The menu was saved: refresh the preview. */
  onMenuSaved: () => void
  /** May publish the menu; otherwise it is sent for approval. */
  canPublish: boolean
  /** The page's comments (useComments), for the «Kommentarer» tab. */
  comments: Comments
}

/** On a phone the panels sit below the preview: opening one brings the tab row up, so the panel shows. */
function bringUp(row: HTMLElement | null) {
  if (!row || row.getBoundingClientRect().top < window.innerHeight * 0.5) return
  row.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

/** A ref for a panel that comes into view when `open` turns true («Stil», «Beskriv endringen»). */
export function useBringUp<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (open) bringUp(ref.current)
  }, [open])
  return ref
}

export function Sidebar({ config, locale, layout, selected, onAdd, presets, onAddPreset, onSelect, onMove, onDragStart, onDragEnd, site, titles, onMenuSaved, canPublish, comments }: Props) {
  const [over, setOver] = useState<number | null>(null)
  // The outline first once the page has sections; adding sections is the other tab.
  const [tab, setTab] = useState<Tab>(layout.length > 0 ? 'outline' : 'add')
  const tablist = useRef<HTMLDivElement>(null)
  const open = (next: Tab) => {
    setTab(next)
    bringUp(tablist.current)
  }
  const { t } = useAdminText()
  const tabs: { id: Tab; label: string }[] = [
    { id: 'outline', label: t('Seksjoner ({n})', { n: layout.length }) },
    { id: 'add', label: t('Legg til') },
    ...(config.menu ? [{ id: 'menu' as const, label: t('Meny') }] : []),
    { id: 'comments', label: t('Kommentarer ({n})', { n: comments.open }) },
  ]
  // A click on the site menu in the preview (Frame.tsx) opens the «Meny» tab; a comment pin or
  // «Kommenter» on a section opens «Kommentarer».
  useEffect(() => {
    const menu = () => (setTab('menu'), bringUp(tablist.current))
    const talk = () => (setTab('comments'), bringUp(tablist.current))
    window.addEventListener('vb:menu', menu)
    window.addEventListener('vb:comments', talk)
    return () => {
      window.removeEventListener('vb:menu', menu)
      window.removeEventListener('vb:comments', talk)
    }
  }, [])
  return (
    <>
      <div ref={tablist} role="tablist" aria-label={t('Venstre panel')} className={p.tabs}>
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            id={`vb-tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls={`vb-${x.id}`}
            tabIndex={tab === x.id ? 0 : -1}
            className={p.tab}
            onClick={() => open(x.id)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
              const i = tabs.findIndex((x) => x.id === tab) + (e.key === 'ArrowRight' ? 1 : -1)
              const next = tabs[(i + tabs.length) % tabs.length].id
              setTab(next)
              document.getElementById(`vb-tab-${next}`)?.focus()
            }}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === 'outline' && (
        <section id="vb-outline" role="tabpanel" aria-labelledby="vb-tab-outline" className={s.panel}>
          {layout.length === 0 && <p className={s.hint}>{t('Ingen ennå.')}</p>}
          {layout.length > 0 && <p className={`${s.hint} ${p.dragTip}`}>{t('Klikk for å gå til seksjonen. Dra eller bruk pilene for å flytte den.')}</p>}
          {layout.length > 0 && <p className={`${s.hint} ${p.touchTip}`}>{t('Trykk for å gå til seksjonen. Bruk pilene for å flytte den.')}</p>}
          <ol className={p.outline}>
            {layout.map((block, i) => {
              const label = config.blocks[block.blockType]?.label ?? block.blockType
              const text = rowSummary(block)
              return (
                <li
                  key={block.id ?? i}
                  draggable
                  data-over={over === i || undefined}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', `move:${i}`)
                    e.dataTransfer.effectAllowed = 'move'
                    onDragStart({ kind: 'move', from: i })
                  }}
                  onDragEnd={() => {
                    setOver(null)
                    onDragEnd()
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setOver(i)
                  }}
                  onDragLeave={() => setOver(null)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setOver(null)
                    const data = e.dataTransfer.getData('text/plain')
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
                    const to = e.clientY > r.top + r.height / 2 ? i + 1 : i
                    if (data.startsWith('move:')) onMove(Number(data.slice(5)), to)
                    onDragEnd()
                  }}
                >
                  <button type="button" className={p.outlineItem} aria-current={selected === i || undefined} onClick={() => onSelect(i)}>
                    <span className={p.outlineLabel}>
                      {i + 1}. {label}
                    </span>
                    {text && <span className={p.outlineText}>{text}</span>}
                  </button>
                  <button type="button" className={s.iconBtn} aria-label={t('Flytt «{name}» opp', { name: text || label })} disabled={i === 0} onClick={() => onMove(i, i - 1)}>
                    <ArrowUp size={16} aria-hidden />
                  </button>
                  <button type="button" className={s.iconBtn} aria-label={t('Flytt «{name}» ned', { name: text || label })} disabled={i === layout.length - 1} onClick={() => onMove(i, i + 2)}>
                    <ArrowDown size={16} aria-hidden />
                  </button>
                </li>
              )
            })}
          </ol>
          <button type="button" className={p.addMore} onClick={() => setTab('add')}>
            <Plus size={16} aria-hidden /> {t('Legg til seksjon')}
          </button>
        </section>
      )}

      {tab === 'menu' && config.menu && (
        <section id="vb-menu" role="tabpanel" aria-labelledby="vb-tab-menu" className={s.panel}>
          <MenuPanel fields={config.menu} site={site} ctx={{ config, locale, titles }} adminRoute="/admin" canPublish={canPublish} onSaved={onMenuSaved} />
        </section>
      )}

      {tab === 'comments' && (
        <section id="vb-comments" role="tabpanel" aria-labelledby="vb-tab-comments" className={s.panel}>
          <CommentsPanel comments={comments} layout={layout} config={config} selected={selected} onSelect={onSelect} />
        </section>
      )}

      {tab === 'add' && (
        <section id="vb-add" role="tabpanel" aria-labelledby="vb-tab-add" className={s.panel}>
          <p className={`${s.hint} ${p.dragTip}`}>{t('Dra en seksjon inn på siden, eller klikk for å legge den til under den valgte.')}</p>
          <p className={`${s.hint} ${p.touchTip}`}>{t('Trykk på en seksjon for å legge den til under den valgte.')}</p>
          {presets.length > 0 && (
            <details className={p.galleryGroup} open>
              <summary>{t('Lagrede seksjoner')}</summary>
              <ul className={p.gallery}>
                {presets.map((preset) => (
                  <li key={preset.id}>
                    <GalleryItem
                      thumb={thumbSrc(preset.block.blockType)}
                      label={preset.name || t('Seksjon {id}', { id: preset.id })}
                      description={config.blocks[preset.block.blockType]?.label ?? ''}
                      data={{ 'data-preset': preset.id }}
                      dragText={`preset:${preset.id}`}
                      drag={{ kind: 'preset', block: preset.block }}
                      onAdd={() => onAddPreset(preset.block)}
                      onDragStart={onDragStart}
                      onDragEnd={onDragEnd}
                    />
                  </li>
                ))}
              </ul>
            </details>
          )}
          {galleryGroups(config).map((group, i) => (
            <details key={group.label} className={p.galleryGroup} open={i === 0}>
              <summary>{t(group.label)}</summary>
              <ul className={p.gallery}>
                {group.blocks.map((b) => {
                  const variants = variantsOf(config, b.slug, sampleFor(locale))
                  return (
                    <li key={b.slug}>
                      <GalleryItem
                        thumb={thumbSrc(b.slug)}
                        label={b.label}
                        description={b.description && t(b.description)}
                        data={{ 'data-block': b.slug }}
                        dragText={`new:${b.slug}`}
                        drag={{ kind: 'new', slug: b.slug }}
                        onAdd={() => onAdd(b.slug)}
                        onDragStart={onDragStart}
                        onDragEnd={onDragEnd}
                      />
                      {variants.length > 0 && (
                        <details className={p.variants}>
                          <summary>{t('Flere utgaver ({n})', { n: variants.length })}</summary>
                          <ul className={p.variantGrid}>
                            {variants.map((v) => (
                              <li key={`${v.field}-${v.value}`}>
                                <GalleryItem
                                  thumb={v.thumb}
                                  label={v.label}
                                  data={{ 'data-variant': `${b.slug}--${v.field}-${v.value}` }}
                                  dragText={`variant:${b.slug}`}
                                  drag={{ kind: 'preset', block: v.block as Block }}
                                  onAdd={() => onAddPreset(v.block as Block)}
                                  onDragStart={onDragStart}
                                  onDragEnd={onDragEnd}
                                />
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </li>
                  )
                })}
              </ul>
            </details>
          ))}
        </section>
      )}
    </>
  )
}

type ItemProps = {
  thumb: string
  label: string
  description?: string
  data: Record<string, string | number>
  dragText: string
  drag: Drag
  onAdd: () => void
  onDragStart: (drag: Drag) => void
  onDragEnd: () => void
}

/** A section in the gallery: click adds it under the selected one, or drag it onto the page. */
function GalleryItem({ thumb, label, description, data, dragText, drag, onAdd, onDragStart, onDragEnd }: ItemProps) {
  const [ok, setOk] = useState(true)
  return (
    <button
      type="button"
      className={p.galleryItem}
      draggable
      {...data}
      onClick={onAdd}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', dragText)
        e.dataTransfer.effectAllowed = 'copy'
        onDragStart(drag)
      }}
      onDragEnd={onDragEnd}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ok ? <img src={thumb} alt="" loading="lazy" onError={() => setOk(false)} /> : <span className={s.noThumb} aria-hidden />}
      <span className={p.galleryText}>
        <span className={p.galleryLabel}>{label}</span>
        {description && <span className={p.galleryDescription}>{description}</span>}
      </span>
    </button>
  )
}
