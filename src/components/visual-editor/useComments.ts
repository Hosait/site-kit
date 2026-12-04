'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { pinsFor, type PageComment } from '@/lib/visual-editor/comments'

import type { Block } from './api'

export type Comments = ReturnType<typeof useComments>

/**
 * The page's comments, for the pins on the page (Frame) and the «Kommentarer» panel: loaded once,
 * and again after every change. The server decides who may write, resolve or delete
 * (src/collections/Comments.ts); a refused change comes back as `false`.
 */
export function useComments(pageId: number, layout: Block[]) {
  const [list, setList] = useState<PageComment[]>([])
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const q = new URLSearchParams({
      'where[doc.value][equals]': String(pageId),
      'where[doc.relationTo][equals]': 'pages',
      depth: '1',
      limit: '200',
      sort: 'createdAt',
      'populate[users][name]': 'true',
      'populate[users][email]': 'true',
    })
    const body = await fetch(`/api/comments?${q}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    if (body) setList(body.docs as PageComment[])
  }, [pageId])

  useEffect(() => {
    const first = setTimeout(load, 0)
    return () => clearTimeout(first)
  }, [load])

  const send = useCallback(
    async (url: string, method: string, body?: unknown) => {
      setBusy(true)
      try {
        const res = await fetch(url, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null)
        if (res?.ok) await load()
        return Boolean(res?.ok)
      } finally {
        setBusy(false)
      }
    },
    [load],
  )

  const pins = useMemo(() => pinsFor(list, layout), [list, layout])
  return {
    list,
    pins,
    /** Open threads, whole-page ones included. */
    open: list.filter((c) => !c.parent && !c.resolved).length,
    busy,
    add: (text: string, blockId?: string, parent?: number) => send('/api/comments', 'POST', { doc: { relationTo: 'pages', value: pageId }, text, blockId, parent }),
    toggle: (c: PageComment) => send(`/api/comments/${c.id}`, 'PATCH', { resolved: !c.resolved }),
    remove: (c: PageComment) => send(`/api/comments/${c.id}`, 'DELETE'),
  }
}
