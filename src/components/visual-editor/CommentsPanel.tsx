'use client'
import { useAuth } from '@payloadcms/ui'
import { useEffect, useRef, useState } from 'react'

import { useAdminText } from '@/lib/admin-i18n/client'
import { rowSummary } from '@/lib/row-summary'
import { threadsOf, type PageComment, type Thread } from '@/lib/visual-editor/comments'
import type { EditorConfig } from '@/lib/visual-editor/schema'

import type { Block } from './api'
import type { Comments } from './useComments'
import s from './editor.module.css'
import p from './panels.module.css'

type Props = {
  comments: Comments
  layout: Block[]
  config: EditorConfig
  selected: number | null
  onSelect: (i: number) => void
}

const authorOf = (c: PageComment) => (typeof c.author === 'object' && c.author ? c.author : null)

/**
 * «Kommentarer» in the visual editor: the page's comment threads beside the page, each tied to its
 * section (the pins on the page open them). New comments go on the selected section, or the whole
 * page. Everyone who can see the page can comment here, reviewers included; the same comments show
 * in the form's sidebar.
 */
export function CommentsPanel({ comments, layout, config, selected, onSelect }: Props) {
  const { t, language } = useAdminText()
  const { user } = useAuth()
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<Thread | null>(null)
  // The section picked in the list; following the selection on the page until the editor picks one.
  const [choice, setChoice] = useState<{ for: number | null; id: string } | null>(null)
  const [note, setNote] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const target = choice && choice.for === selected ? choice.id : selected !== null ? (layout[selected]?.id ?? '') : ''

  // A pin or «Kommenter» on the page: write about that section.
  useEffect(() => {
    const focus = () => setTimeout(() => box.current?.focus(), 0)
    window.addEventListener('vb:comments', focus)
    return () => window.removeEventListener('vb:comments', focus)
  }, [])

  const indexOf = (blockId?: string | null) => (blockId ? layout.findIndex((b) => b.id === blockId) : -1)
  const sectionName = (i: number) => `${i + 1}. ${rowSummary(layout[i]) || config.blocks[layout[i].blockType]?.label || layout[i].blockType}`
  const when = (iso: string) => new Date(iso).toLocaleString(language === 'en' ? 'en-GB' : 'nb-NO', { dateStyle: 'short', timeStyle: 'short' })
  const { open, resolved } = threadsOf(comments.list, layout)

  async function submit() {
    if (!text.trim()) return
    const ok = replyTo ? await comments.add(text.trim(), replyTo.comment.blockId ?? undefined, replyTo.comment.id) : await comments.add(text.trim(), target || undefined)
    setNote(ok ? t('Kommentaren er lagret.') : t('Kunne ikke lagre kommentaren.'))
    if (ok) {
      setText('')
      setReplyTo(null)
    }
  }

  const entry = (c: PageComment, thread?: Thread) => (
    <div className={p.commentEntry}>
      <p className={p.commentMeta}>
        <strong>{authorOf(c)?.name || authorOf(c)?.email || t('Ukjent')}</strong> · {when(c.createdAt)}
      </p>
      <p className={p.commentText}>{c.text}</p>
      <div className={p.commentActions}>
        {thread && !c.resolved && (
          <button type="button" className={s.btn} onClick={() => (setReplyTo(thread), box.current?.focus())}>
            {t('Svar')}
          </button>
        )}
        {thread && (
          <button type="button" className={s.btn} disabled={comments.busy} onClick={() => void comments.toggle(c)}>
            {c.resolved ? t('Åpne igjen') : t('Løst')}
          </button>
        )}
        {authorOf(c)?.id === user?.id || c.author === user?.id ? (
          <button type="button" className={s.btn} disabled={comments.busy} onClick={() => window.confirm(t('Slette kommentaren?')) && void comments.remove(c)}>
            {t('Slett')}
          </button>
        ) : null}
      </div>
    </div>
  )

  const thread = (th: Thread) => {
    const i = indexOf(th.comment.blockId)
    return (
      <li key={th.comment.id} className={p.comment} data-resolved={th.comment.resolved || undefined}>
        {!th.comment.blockId ? (
          <span className={p.commentSection}>{t('Hele siden')}</span>
        ) : i < 0 ? (
          <span className={p.commentSection}>{t('Seksjon som er fjernet')}</span>
        ) : (
          <button type="button" className={p.commentSection} aria-current={selected === i || undefined} onClick={() => onSelect(i)}>
            {sectionName(i)}
          </button>
        )}
        {entry(th.comment, th)}
        {th.replies.length > 0 && (
          <ul className={p.commentReplies}>
            {th.replies.map((r) => (
              <li key={r.id}>{entry(r)}</li>
            ))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <div className={p.inspector}>
      <form
        className={p.commentForm}
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {replyTo ? (
          <p className={s.hint}>
            {t('Svar til {name}', { name: authorOf(replyTo.comment)?.name || t('Ukjent') })}{' '}
            <button type="button" className={s.btn} onClick={() => setReplyTo(null)}>
              {t('Avbryt')}
            </button>
          </p>
        ) : (
          <label className={p.commentLabel}>
            {t('Gjelder')}
            <select value={target} onChange={(e) => setChoice({ for: selected, id: e.target.value })}>
              <option value="">{t('Hele siden')}</option>
              {layout.map((b, i) => (b.id ? <option key={b.id} value={b.id}>{sectionName(i)}</option> : null))}
            </select>
          </label>
        )}
        <label className={p.commentLabel}>
          {t('Ny kommentar')}
          <textarea ref={box} rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <button type="submit" className={s.primary} disabled={comments.busy || !text.trim()}>
          {replyTo ? t('Send svar') : t('Kommenter')}
        </button>
        <p role="status" className={s.hint}>
          {note}
        </p>
      </form>
      {open.length === 0 && <p className={s.hint}>{t('Ingen åpne kommentarer.')}</p>}
      <ul className={p.comments}>{open.map(thread)}</ul>
      {resolved.length > 0 && (
        <details className={p.commentsResolved}>
          <summary>{t('Løste ({n})', { n: resolved.length })}</summary>
          <ul className={p.comments}>{resolved.map(thread)}</ul>
        </details>
      )}
    </div>
  )
}
