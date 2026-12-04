/**
 * A short text that names a block or array row in the admin, so a list of sections or menu items
 * reads «Om oss», «We invest to deliver…» instead of «Tekst · Untitled» or «Nav 01».
 * Pure: used by the row labels in src/components/admin/RowLabels.tsx.
 */

// Fields that usually say what a row is about, best first.
const KEYS = ['blockName', 'title', 'heading', 'label', 'name', 'question', 'quote', 'text', 'intro', 'richText', 'caption', 'value', 'url'] as const
// Groups that hold settings, not content.
const SKIP = new Set(['section', 'look', 'id', 'blockType'])

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The words in a Lexical rich text value, or '' when the value is not rich text. */
function richTextWords(value: unknown, max: number): string {
  if (!isObj(value) || !isObj(value.root)) return ''
  const words: string[] = []
  let length = 0
  const walk = (node: unknown) => {
    if (length >= max || !isObj(node)) return
    if (typeof node.text === 'string' && node.text.trim()) {
      words.push(node.text.trim())
      length += node.text.length
    }
    if (Array.isArray(node.children)) node.children.forEach(walk)
  }
  walk(value.root)
  return words.join(' ')
}

function textOf(value: unknown, max: number): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  return richTextWords(value, max)
}

function find(data: unknown, max: number, depth: number): string {
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = find(item, max, depth)
      if (found) return found
    }
    return ''
  }
  if (!isObj(data)) return ''
  // A picture, video or file: its alt text names it, its address does not («/api/media/file/…»).
  if (typeof data.filename === 'string' && typeof data.mimeType === 'string') return textOf(data.alt, max)
  for (const key of KEYS) {
    const found = textOf(data[key], max)
    if (found) return found
  }
  if (depth <= 0) return ''
  for (const [key, value] of Object.entries(data)) {
    if (SKIP.has(key) || (KEYS as readonly string[]).includes(key)) continue
    const found = find(value, max, depth - 1)
    if (found) return found
  }
  return ''
}

/** The row's name or its first words, cut to `max` characters; '' when there is no text. */
export function rowSummary(data: unknown, max = 70): string {
  const text = find(data, max, 3).replace(/\s+/g, ' ')
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}
