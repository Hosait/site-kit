import { slugify } from './slugify'

/** A heading the page's contents list links to. */
export type ContentsItem = { id: string; text: string }

type Node = { type?: string; tag?: string; text?: string; children?: Node[] }

/** The plain text of a rich-text node and everything in it. */
export function nodeText(node: Node): string {
  if (typeof node.text === 'string') return node.text
  return (node.children ?? []).map(nodeText).join('')
}

/** The anchor of a heading: its text as a slug, so «Approach & Implementation» is #approach-implementation. */
export const headingId = (text: string) => slugify(text)

const isRichText = (v: unknown): v is { root: Node } =>
  Boolean(v && typeof v === 'object' && 'root' in v && Array.isArray((v as { root: Node }).root?.children))

/** The h2 headings in the rich text anywhere in one block (its text fields, columns, tabs). */
function headingsIn(value: unknown, out: ContentsItem[]) {
  if (Array.isArray(value)) return value.forEach((v) => headingsIn(v, out))
  if (!value || typeof value !== 'object') return
  if (isRichText(value)) {
    for (const node of value.root.children ?? []) {
      if (node.type !== 'heading' || node.tag !== 'h2') continue
      const text = nodeText(node).trim()
      if (text) out.push({ id: headingId(text), text })
    }
    return
  }
  for (const v of Object.values(value)) headingsIn(v, out)
}

/**
 * The page's contents list: the h2 headings in its text, in order, and the index of the first
 * section that has one. The sections before it (the hero, a row of facts) stay full width.
 */
export function pageContents(blocks: unknown[] | null | undefined): { items: ContentsItem[]; start: number } {
  const items: ContentsItem[] = []
  let start = -1
  ;(blocks ?? []).forEach((block, i) => {
    const n = items.length
    headingsIn(block, items)
    if (start < 0 && items.length > n) start = i
  })
  return { items, start: Math.max(start, 0) }
}
