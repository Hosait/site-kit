import { tr } from '@/lib/admin-i18n'
import { editorHref, type EditLanguage } from '@/lib/visual-editor/edit-on-page'

/** A marked section on the live page, in page coordinates (top and right edge). */
export type SectionBox = { i: number; top: number; right: number }

type Props = {
  kind: string
  id: number
  locale: string
  /** The admin language, from the hint cookie. */
  lang: EditLanguage
  boxes: SectionBox[]
  hidden: boolean
  onToggle: () => void
}

const SIZE = 44
const INSET = 8

// Neutral editor chrome, the same on every site's theme; white on #111827 passes WCAG AA.
const CSS = `
.kit-edit-pencil{position:absolute;z-index:2147482000;display:flex;align-items:center;justify-content:center;width:${SIZE}px;height:${SIZE}px;border-radius:9999px;background:#111827;color:#fff;opacity:.85;box-shadow:0 1px 4px rgba(0,0,0,.35);transition:opacity .15s}
.kit-edit-pencil:hover,.kit-edit-pencil:focus-visible{opacity:1}
.kit-edit-bar{position:fixed;left:16px;bottom:16px;z-index:2147482001;display:flex;gap:4px;padding:4px;border-radius:9999px;background:#111827;box-shadow:0 2px 8px rgba(0,0,0,.35);font:500 14px/1.2 system-ui,sans-serif}
.kit-edit-btn{display:inline-flex;align-items:center;min-height:${SIZE}px;padding:0 16px;border:0;border-radius:9999px;background:transparent;color:#fff;font:inherit;text-decoration:none;cursor:pointer}
.kit-edit-btn:hover{background:rgba(255,255,255,.15)}
.kit-edit a:focus-visible,.kit-edit button:focus-visible{outline:3px solid #60a5fa;outline-offset:2px}
@media print{.kit-edit{display:none}}
`

const Pencil = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
)

/**
 * What a signed-in editor sees on the live page: a pencil in the top-right corner of each section
 * (a page's own sections; a shared section opens with the page), and a bar to open the page or
 * hide the pencils. Links only: the editor saves drafts, and nothing is changed on this page.
 */
export function EditLayer({ kind, id, locale, lang, boxes, hidden, onToggle }: Props) {
  const t = (nb: string, vars?: Record<string, number>) => tr(nb, lang, vars)
  const page = editorHref({ kind, id, locale })
  if (!page) return null
  return (
    <div className="kit-edit" lang={lang === 'en' ? 'en' : 'nb'}>
      <style>{CSS}</style>
      {!hidden &&
        kind === 'page' &&
        boxes.map((b) => (
          <a
            key={b.i}
            href={editorHref({ kind, id, locale, section: b.i }) ?? page}
            className="kit-edit-pencil"
            style={{ top: `${b.top + INSET}px`, left: `${b.right - SIZE - INSET}px` }}
            aria-label={t('Rediger seksjon {n}', { n: b.i + 1 })}
            title={t('Rediger seksjon {n}', { n: b.i + 1 })}
          >
            <Pencil />
          </a>
        ))}
      <div className="kit-edit-bar" role="region" aria-label={t('Redigering')}>
        <a href={page} className="kit-edit-btn">
          <span>{t('Rediger siden')}</span>
        </a>
        <button type="button" aria-pressed={hidden} className="kit-edit-btn" onClick={onToggle}>
          {hidden ? t('Vis redigeringsknappene') : t('Skjul redigeringsknappene')}
        </button>
      </div>
    </div>
  )
}
