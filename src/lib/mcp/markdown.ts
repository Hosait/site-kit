/**
 * Article text from an AI tool comes as Markdown and is stored as rich text (Lexical). Before
 * conversion raw HTML goes and headings fit the editor (h2–h4); after it, links other than
 * http(s) and mailto keep only their text. Pure: the Lexical conversion itself is passed in.
 */
export const MAX_MARKDOWN = 200_000

const TAG = /<!--[\s\S]*?-->|<\/?[A-Za-z][^<>]*>/g

export function cleanMarkdown(md: string): string {
  return md
    .replace(/\r\n?/g, '\n')
    .replace(TAG, '')
    .replace(/^#{5,6}(?=[ \t])/gm, '####')
    .replace(/^#(?=[ \t])/gm, '##')
}

type Node = { type?: string; fields?: { url?: unknown }; url?: unknown; children?: Node[]; root?: Node }
const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/))/i

/** Replaces links whose address is not http(s), mailto or a path on the site by their text. Changes the tree in place. */
export function safeLinks(node: Node | null | undefined): void {
  if (!node || typeof node !== 'object') return
  if (node.root) safeLinks(node.root)
  if (!Array.isArray(node.children)) return
  node.children = node.children.flatMap((c) => {
    safeLinks(c)
    const isLink = c?.type === 'link' || c?.type === 'autolink'
    const url = String(c?.fields?.url ?? c?.url ?? '')
    return isLink && !SAFE_URL.test(url.trim()) ? (c.children ?? []) : [c]
  })
}
