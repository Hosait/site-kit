'use client'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, House } from 'lucide-react'
import { useState, type DragEvent, type ReactNode } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { applyMove, buildTree, HOME_ERRORS, MOVE_ERRORS, planHome, planMove, type Position, type TreeNode, type TreePage } from '@/lib/page-tree'

import s from './pageTree.module.css'

type Props = {
  pages: TreePage[]
  /** May move pages (publishers and admins): moving changes live addresses. */
  canMove: boolean
  adminRoute: string
  locale: string
  /** More than one site: a tree per site, with its name. */
  showSite: boolean
}

/** Where on a row the pointer is: the top quarter drops before it, the bottom quarter after, the middle inside. */
function zoneOf(e: DragEvent<HTMLElement>): Position {
  const r = e.currentTarget.getBoundingClientRect()
  const y = (e.clientY - r.top) / r.height
  return y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'inside'
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={s.iconBtn} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}

export function PageTree({ pages: initial, canMove, adminRoute, locale, showSite }: Props) {
  const { t } = useAdminText()
  const [pages, setPages] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [dragging, setDragging] = useState<number | null>(null)
  const [drop, setDrop] = useState<{ id: number; position: Position } | null>(null)
  // The page «Gjør til forside» was clicked on: it asks before the swap, which is live at once.
  const [homeAsk, setHomeAsk] = useState<number | null>(null)
  const nameOf = (id: number) => pages.find((p) => p.id === id)?.title || t('Uten tittel')

  async function move(id: number, target: number, position: Position) {
    const plan = planMove(pages, id, target, position)
    if (typeof plan === 'string') return setNote(t(MOVE_ERRORS[plan]))
    const name = nameOf(id)
    const before = pages
    setPages(applyMove(pages, plan))
    setBusy(true)
    setNote(t('Flytter «{name}» …', { name }))
    try {
      setPages(await send('tree-move', { id, target, position }, t('Kunne ikke flytte siden.')))
      setNote(t('«{name}» er flyttet.', { name }))
    } catch (error) {
      setPages(before)
      setNote(error instanceof Error ? error.message : t('Kunne ikke flytte siden.'))
    } finally {
      setBusy(false)
    }
  }

  /** Posts to the tree's endpoints (src/collections/pageTree.ts); they answer with the pages as saved. */
  async function send(path: string, payload: object, fallback: string): Promise<TreePage[]> {
    const res = await fetch(`/api/pages/${path}?locale=${encodeURIComponent(locale)}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const body = (await res.json().catch(() => ({}))) as { pages?: TreePage[]; errors?: { message?: string }[] }
    if (!res.ok || !body.pages) throw new Error(body.errors?.[0]?.message || fallback)
    return body.pages
  }

  async function makeHome(id: number) {
    setHomeAsk(null)
    const plan = planHome(pages, id)
    if (typeof plan === 'string') return setNote(t(HOME_ERRORS[plan]))
    const name = nameOf(id)
    setBusy(true)
    setNote(t('Gjør «{name}» til forside …', { name }))
    try {
      setPages(await send('tree-home', { id }, t('Kunne ikke gjøre siden til forside.')))
      setNote(t('«{name}» er forsiden.', { name }))
    } catch (error) {
      setNote(error instanceof Error ? error.message : t('Kunne ikke gjøre siden til forside.'))
    } finally {
      setBusy(false)
    }
  }

  const rows = (nodes: TreeNode[], parent: TreeNode | null): ReactNode => (
    <ul className={s.list}>
      {nodes.map((n, i) => {
        const prev = nodes[i - 1]
        const next = nodes[i + 1]
        const name = n.title || t('Uten tittel')
        const movable = canMove && !n.isHome && !busy
        return (
          <li key={n.id}>
            <div
              className={s.row}
              draggable={movable}
              data-dragging={dragging === n.id || undefined}
              data-drop={drop?.id === n.id ? drop.position : undefined}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', String(n.id))
                e.dataTransfer.effectAllowed = 'move'
                setDragging(n.id)
              }}
              onDragEnd={() => {
                setDragging(null)
                setDrop(null)
              }}
              onDragOver={(e) => {
                if (dragging === null || dragging === n.id) return
                e.preventDefault()
                const position = n.isHome ? 'after' : zoneOf(e)
                if (drop?.id !== n.id || drop.position !== position) setDrop({ id: n.id, position })
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                const position = drop?.position ?? 'after'
                setDrop(null)
                if (dragging !== null && dragging !== n.id) void move(dragging, n.id, position)
              }}
            >
              <span className={s.text}>
                <a href={`${adminRoute}/visual/pages/${n.id}`} className={s.title}>
                  {name}
                </a>
                {(n.path || n.isHome) && <span className={s.path}>/{n.path}</span>}
              </span>
              {n.isHome && <span className={s.badge}>{t('Forside')}</span>}
              {n.status === 'draft' && <span className={s.badge}>{t('Utkast')}</span>}
              {canMove && !n.isHome && (
                <span className={s.tools}>
                  <IconButton label={t('Flytt «{name}» opp', { name })} disabled={busy || !prev || prev.isHome} onClick={() => move(n.id, prev.id, 'before')}>
                    <ArrowUp size={16} aria-hidden />
                  </IconButton>
                  <IconButton label={t('Flytt «{name}» ned', { name })} disabled={busy || !next} onClick={() => move(n.id, next.id, 'after')}>
                    <ArrowDown size={16} aria-hidden />
                  </IconButton>
                  <IconButton label={t('Flytt «{name}» ut ett nivå', { name })} disabled={busy || !parent} onClick={() => parent && move(n.id, parent.id, 'after')}>
                    <ArrowLeft size={16} aria-hidden />
                  </IconButton>
                  <IconButton
                    label={prev ? t('Legg «{name}» under «{parent}»', { name, parent: prev.title || t('Uten tittel') }) : t('Legg under siden over')}
                    disabled={busy || !prev || prev.isHome}
                    onClick={() => move(n.id, prev.id, 'inside')}
                  >
                    <ArrowRight size={16} aria-hidden />
                  </IconButton>
                  <IconButton label={t('Gjør «{name}» til forside', { name })} disabled={busy} onClick={() => setHomeAsk(n.id)}>
                    <House size={16} aria-hidden />
                  </IconButton>
                </span>
              )}
            </div>
            {homeAsk === n.id && (
              <div className={s.confirm} role="group" aria-label={t('Gjør «{name}» til forside', { name })}>
                <p>
                  {t('«{name}» blir forsiden, og «{old}» blir en vanlig side øverst. Adressene endres på nettstedet med en gang.', {
                    name,
                    old: pages.find((p) => p.site === n.site && p.isHome)?.title || t('Uten tittel'),
                  })}
                </p>
                <button type="button" className={s.confirmBtn} disabled={busy} onClick={() => makeHome(n.id)}>
                  {t('Gjør til forside')}
                </button>
                <button type="button" className={s.cancelBtn} onClick={() => setHomeAsk(null)}>
                  {t('Avbryt')}
                </button>
              </div>
            )}
            {n.children.length > 0 && rows(n.children, n)}
          </li>
        )
      })}
    </ul>
  )

  const sites = [...new Set(pages.map((p) => p.site))].sort()
  return (
    <div className={s.tree}>
      <p className={s.hint}>
        {canMove
          ? t('Dra en side for å flytte den: over eller under en annen side, eller midt på den for å legge den under. Pilene gjør det samme med tastaturet.')
          : t('Bare de som kan publisere, kan flytte sider.')}
      </p>
      {canMove && <p className={s.hint}>{t('En side med upubliserte endringer flyttes i utkastet, og flytter på nettstedet når den publiseres.')}</p>}
      <p role="status" className={s.note}>
        {note}
      </p>
      {pages.length === 0 && <p className={s.hint}>{t('Ingen sider ennå.')}</p>}
      {sites.map((site) =>
        showSite ? (
          <section key={site} aria-label={site}>
            <h2 className={s.site}>{site}</h2>
            {rows(buildTree(pages, site), null)}
          </section>
        ) : (
          <div key={site}>{rows(buildTree(pages, site), null)}</div>
        ),
      )}
    </div>
  )
}
