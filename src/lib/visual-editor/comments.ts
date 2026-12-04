/**
 * Comments in the visual editor: which sections have open threads (the pins on the page) and the
 * threads in the order the panel shows them. Pure, so it is tested without a browser.
 * The comments themselves are the `comments` collection (src/collections/Comments.ts).
 */
type Ref = { id: number } | number | null | undefined

export type PageComment = {
  id: number
  text: string
  blockId?: string | null
  resolved?: boolean | null
  createdAt: string
  author?: { id: number; name?: string | null; email?: string | null } | number | null
  parent?: Ref
}

export type Thread = { comment: PageComment; replies: PageComment[] }

const idOf = (r: Ref) => (typeof r === 'object' && r ? r.id : (r ?? null))

/** Open threads per section, by the section's place on the page; threads on sections no longer there are left out. */
export function pinsFor(comments: PageComment[], layout: { id?: string | null }[]): Record<number, number> {
  const index = new Map(layout.flatMap((b, i) => (b.id ? [[b.id, i] as const] : [])))
  const pins: Record<number, number> = {}
  for (const c of comments) {
    if (idOf(c.parent) !== null || c.resolved || !c.blockId) continue
    const i = index.get(c.blockId)
    if (i !== undefined) pins[i] = (pins[i] ?? 0) + 1
  }
  return pins
}

/**
 * Threads, open before resolved; within each, in page order (whole-page comments first, then by
 * section, removed sections last) and then oldest first. Replies oldest first under their thread.
 */
export function threadsOf(comments: PageComment[], layout: { id?: string | null }[]): { open: Thread[]; resolved: Thread[] } {
  const index = new Map(layout.flatMap((b, i) => (b.id ? [[b.id, i] as const] : [])))
  const place = (c: PageComment) => (!c.blockId ? -1 : (index.get(c.blockId) ?? Number.MAX_SAFE_INTEGER))
  const byTime = (a: PageComment, b: PageComment) => a.createdAt.localeCompare(b.createdAt)
  const threads = comments
    .filter((c) => idOf(c.parent) === null)
    .sort((a, b) => place(a) - place(b) || byTime(a, b))
    .map((comment) => ({ comment, replies: comments.filter((r) => idOf(r.parent) === comment.id).sort(byTime) }))
  return { open: threads.filter((th) => !th.comment.resolved), resolved: threads.filter((th) => th.comment.resolved) }
}
