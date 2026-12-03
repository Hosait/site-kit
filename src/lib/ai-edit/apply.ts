import { appearanceProblems, COLOR_LABELS, HEADER_LABELS, mergeAppearance, type AppearanceData } from '@/lib/appearance'
import { HEX, type ColorKey, type Theme } from '@/lib/theme'
import type { HeaderLayout } from '@/lib/theme-tokens'
import { applyText, textLeaves } from '@/lib/visual-editor/leaves'
import { newBlock, richText } from '@/lib/visual-editor/presets'
import { defaultsFor, getAt, newId, setAt, type EdField, type EditorConfig, type Path } from '@/lib/visual-editor/schema'
import { BUTTON_SHAPES } from '@/lib/visual-editor/style'

import { MAX_OPS, type AiOp, type AiPatch, type Scalar } from './ops'

/**
 * Applies a model's patch to a page layout (and the site's style draft), checking every op against
 * the block schema the editor uses. All or nothing: one bad op and nothing is applied. Pure, so the
 * same rules hold in tests and on the server.
 */
export type Block = Record<string, unknown> & { blockType: string; id?: string }
export type Change = { kind: 'text' | 'setting' | 'added' | 'removed' | 'moved' | 'style'; where: string; before?: string; after?: string }
export type Applied = { layout: Block[]; appearance: AppearanceData | null; changes: Change[] }
export type ApplyOptions = { canStyle: boolean; appearance: AppearanceData | null; baseTheme: Theme; addable: readonly string[] }

const MAX_TEXT = 4000
const MAX_RICH = 12000
const HTML = /<\s*\/?\s*[a-z!?][^>]*>/i
const LINK = /^(https?:\/\/[^\s<>"]+|mailto:[^\s<>"]+)$/i
/** Text fields that hold an address: only http, https and mailto, or empty. */
export const isLinkField = (name: string) => /^(url|href)$|Url$/.test(name)
/** Fields the model never sets: free CSS classes are for developers. */
export const AI_SKIP_FIELDS = new Set(['styleClass'])

export const parsePath = (s: string): Path =>
  s.split('.').filter(Boolean).map((seg) => (/^\d+$/.test(seg) ? Number(seg) : seg))

type NewRow = { path: Path; fields: EdField[] }
type Target = { field: EdField; path: Path; trail: string[]; rich?: Path; newRows: NewRow[] }

/** Follows a dot path through groups, list rows and nested blocks to one field. */
function resolve(data: unknown, fields: EdField[], segs: Path, cfg: EditorConfig, base: Path = [], trail: string[] = [], newRows: NewRow[] = []): Target | string {
  const [name, ...rest] = segs
  if (typeof name !== 'string') return 'mangler et feltnavn'
  const f = fields.find((x) => x.name === name)
  if (!f || AI_SKIP_FIELDS.has(name)) return `ukjent felt «${name}»`
  const path = [...base, name]
  const t = [...trail, f.label]
  const value = (data as Record<string, unknown> | null | undefined)?.[name]
  if (!rest.length) return { field: f, path, trail: t, newRows }
  if (f.kind === 'group') return resolve(value, f.fields, rest, cfg, path, t, newRows)
  if (f.kind === 'richText') return { field: f, path, trail: t, rich: [...path, ...rest], newRows }
  const [idx, ...after] = rest
  if (typeof idx !== 'number') return `«${f.label}» trenger et radnummer`
  const rows = Array.isArray(value) ? value : []
  if (f.kind === 'array') {
    if (idx > rows.length) return `«${f.label}» har bare ${rows.length} rader`
    const adding = idx === rows.length
    if (adding && f.maxRows !== undefined && rows.length >= f.maxRows) return `«${f.label}» har plass til høyst ${f.maxRows}`
    if (!after.length) return { field: f, path: [...path, idx], trail: [...t, String(idx + 1)], newRows }
    const added = adding ? [...newRows, { path: [...path, idx], fields: f.fields }] : newRows
    return resolve(rows[idx] ?? {}, f.fields, after, cfg, [...path, idx], [...t, String(idx + 1)], added)
  }
  if (f.kind === 'blocks') {
    const nested = rows[idx] as Block | undefined
    const def = nested ? cfg.blocks[nested.blockType] : undefined
    if (!def || !after.length) return `«${f.label}» ${idx + 1} finnes ikke`
    return resolve(nested, def.fields, after, cfg, [...path, idx], [...t, `${def.label} ${idx + 1}`], newRows)
  }
  return `«${f.label}» har ingen underfelt`
}

const withRows = (block: Block, rows: NewRow[]): Block => rows.reduce((b, r) => setAt(b, r.path, { ...defaultsFor(r.fields), id: newId() }), block)
const plainOf = (value: unknown, cfg: EditorConfig) =>
  textLeaves({ v: value }, [{ name: 'v', label: '', kind: 'richText' }], cfg).map((l) => l.value).join('\n')
const shown = (v: unknown) => (v === undefined || v === null || v === '' ? '(tom)' : String(v))

/** Sets a text field, a paragraph of rich text, or a whole rich-text field (as paragraphs). */
function writeText(block: Block, fields: EdField[], target: Target, text: string, cfg: EditorConfig): { block: Block; before: string } | string {
  const { field } = target
  if (HTML.test(text)) return 'HTML er ikke tillatt, bare ren tekst'
  if (target.rich) {
    const leaf = textLeaves(block, fields, cfg).find((l) => l.rich && l.path.join('.') === target.rich!.join('.'))
    if (!leaf) return `finner ikke teksten «${target.rich.join('.')}»`
    if (text.length > MAX_TEXT) return `teksten er lengre enn ${MAX_TEXT} tegn`
    return { block: applyText(block, leaf, text.replace(/\s*\n\s*/g, ' ').trim()), before: leaf.value }
  }
  if (field.kind === 'richText') {
    if (text.length > MAX_RICH) return `teksten er lengre enn ${MAX_RICH} tegn`
    const paragraphs = text.split(/\n\s*\n/).map((s) => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)
    return { block: setAt(withRows(block, target.newRows), target.path, richText(...paragraphs)), before: plainOf(getAt(block, target.path), cfg) }
  }
  if (field.kind !== 'text') return `«${target.trail.join(' – ')}» er ikke et tekstfelt`
  if (text.length > MAX_TEXT) return `teksten er lengre enn ${MAX_TEXT} tegn`
  if (isLinkField(field.name) && text !== '' && !LINK.test(text)) return 'en lenke må begynne med https://, http:// eller mailto:'
  return { block: setAt(withRows(block, target.newRows), target.path, text), before: shown(getAt(block, target.path)) }
}

/** Sets a choice, number or true/false field to a value the schema allows. */
function writeOption(block: Block, target: Target, value: Scalar): { block: Block; before: string; after: string } | string {
  const f = target.field
  const name = `«${target.trail.join(' – ')}»`
  const set = () => setAt(withRows(block, target.newRows), target.path, value)
  const before = getAt(block, target.path)
  if (f.kind === 'select') {
    const option = f.options.find((o) => o.value === value)
    if (f.many || !option) return `${name} kan ikke være «${String(value)}»`
    return { block: set(), before: f.options.find((o) => o.value === before)?.label ?? shown(before), after: option.label }
  }
  if (f.kind === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value) || (f.min !== undefined && value < f.min) || (f.max !== undefined && value > f.max)) return `${name} kan ikke være ${String(value)}`
    return { block: set(), before: shown(before), after: String(value) }
  }
  if (f.kind === 'checkbox') {
    if (typeof value !== 'boolean') return `${name} må være true eller false`
    return { block: set(), before: before ? 'på' : 'av', after: value ? 'på' : 'av' }
  }
  if (f.kind === 'upload' || f.kind === 'relationship') return `${name} velges av en person`
  return `${name} er ikke et valg`
}

export function applyPatch(layout: Block[], patch: AiPatch, cfg: EditorConfig, opts: ApplyOptions): { ok: true; applied: Applied } | { ok: false; errors: string[] } {
  if (patch.ops.length > MAX_OPS) return { ok: false, errors: [`høyst ${MAX_OPS} endringer i ett forslag`] }
  // Each section keeps the number the model saw, so removes and moves never shift a later op.
  type Item = { key: string; anchor?: number; block: Block }
  const work: Item[] = layout.map((block, i) => ({ key: `#${i + 1}`, block }))
  let appearance: AppearanceData | null = opts.appearance ? structuredClone(opts.appearance) : null
  let styled = false
  const errors: string[] = []
  const changes: Change[] = []

  const at = (n: number) => work.findIndex((w) => w.key === `#${n}`)
  const name = (n: number, b: Block) => `Seksjon ${n} (${cfg.blocks[b.blockType]?.label ?? b.blockType})`
  const insertAfter = (anchor: number, item: Item): boolean => {
    if (anchor !== 0 && at(anchor) < 0) return false
    let pos = anchor === 0 ? 0 : at(anchor) + 1
    while (work[pos]?.anchor === anchor) pos++
    work.splice(pos, 0, { ...item, anchor })
    return true
  }
  /** One field of a block; `n` is the section number for messages. */
  const edit = (block: Block, path: string, value: Scalar, where: string): { block: Block; change: Change } | string => {
    const def = cfg.blocks[block.blockType]
    if (!def) return `ukjent seksjonstype «${block.blockType}»`
    const target = resolve(block, def.fields, parsePath(path), cfg)
    if (typeof target === 'string') return target
    const label = `${where} – ${target.trail.join(' – ')}`
    if (typeof value === 'string' && (target.field.kind === 'text' || target.field.kind === 'richText')) {
      const r = writeText(block, def.fields, target, value, cfg)
      return typeof r === 'string' ? r : { block: r.block, change: { kind: 'text', where: label, before: r.before, after: value } }
    }
    const r = writeOption(block, target, value)
    return typeof r === 'string' ? r : { block: r.block, change: { kind: 'setting', where: label, before: r.before, after: r.after } }
  }
  const style = (): AppearanceData | null => (opts.canStyle && appearance ? appearance : null)

  patch.ops.forEach((op: AiOp, k) => {
    const fail = (why: string) => errors.push(`Endring ${k + 1}: ${why}.`)
    if ('block' in op && at(op.block) < 0) return fail(`seksjon ${op.block} finnes ikke`)
    switch (op.op) {
      case 'setText':
      case 'setOption': {
        const item = work[at(op.block)]
        const r = edit(item.block, op.path, op.op === 'setText' ? op.text : op.value, name(op.block, item.block))
        if (typeof r === 'string') return fail(r)
        item.block = r.block
        return void changes.push(r.change)
      }
      case 'removeItem': {
        const item = work[at(op.block)]
        const segs = parsePath(op.path)
        const idx = segs.at(-1)
        const def = cfg.blocks[item.block.blockType]
        const target = def ? resolve(item.block, def.fields, segs.slice(0, -1), cfg) : 'ukjent seksjon'
        if (typeof target === 'string') return fail(target)
        const rows = getAt(item.block, target.path)
        if (target.field.kind !== 'array' || typeof idx !== 'number' || !Array.isArray(rows) || idx >= rows.length) return fail(`raden «${op.path}» finnes ikke`)
        item.block = setAt(item.block, target.path, rows.filter((_, i) => i !== idx))
        return void changes.push({ kind: 'removed', where: `${name(op.block, item.block)} – ${target.trail.join(' – ')} ${idx + 1}` })
      }
      case 'addBlock': {
        const def = cfg.blocks[op.blockType]
        if (!def || !opts.addable.includes(op.blockType)) return fail(`«${op.blockType}» kan ikke legges til her`)
        let block = newBlock(op.blockType, cfg) as Block
        for (const v of op.values) {
          const r = edit(block, v.path, v.value, `Ny seksjon (${def.label})`)
          if (typeof r === 'string') return fail(r)
          block = r.block
        }
        if (!insertAfter(op.after, { key: `+${k}`, block })) return fail(`seksjon ${op.after} finnes ikke`)
        return void changes.push({ kind: 'added', where: `Ny seksjon (${def.label}) etter seksjon ${op.after}` })
      }
      case 'removeBlock': {
        const [item] = work.splice(at(op.block), 1)
        return void changes.push({ kind: 'removed', where: name(op.block, item.block) })
      }
      case 'moveBlock': {
        if (op.after === op.block) return fail('en seksjon kan ikke flyttes etter seg selv')
        const i = at(op.block)
        const [item] = work.splice(i, 1)
        if (!insertAfter(op.after, item)) {
          work.splice(i, 0, item)
          return fail(`seksjon ${op.after} finnes ikke`)
        }
        return void changes.push({ kind: 'moved', where: name(op.block, item.block), after: op.after === 0 ? 'øverst' : `etter seksjon ${op.after}` })
      }
      case 'setColor':
      case 'setButtonShape':
      case 'setHeaderLayout': {
        const a = style()
        if (!a) return fail('du kan ikke endre stilen for nettstedet')
        styled = true
        if (op.op === 'setColor') {
          const token = op.token as ColorKey
          if (!(token in COLOR_LABELS) || !HEX.test(op.value)) return fail(`fargen må være på formen #rrggbb`)
          const before = a.colors?.[token] ?? opts.baseTheme.colors[token]
          appearance = { ...a, colors: { ...a.colors, [token]: op.value.toLowerCase() } }
          return void changes.push({ kind: 'style', where: `Stil – ${COLOR_LABELS[token]}`, before, after: op.value.toLowerCase() })
        }
        if (op.op === 'setButtonShape') {
          const shape = BUTTON_SHAPES.find((s) => s.value === op.value)
          if (!shape) return fail('ukjent knappeform')
          appearance = { ...a, radius: { ...a.radius, button: shape.value } }
          return void changes.push({ kind: 'style', where: 'Stil – Knapper', after: shape.label })
        }
        const layoutLabel = HEADER_LABELS[op.value as HeaderLayout]
        if (!layoutLabel) return fail('ukjent oppsett for toppen av siden')
        appearance = { ...a, header: { ...a.header, layout: op.value } }
        return void changes.push({ kind: 'style', where: 'Stil – Toppen av siden', after: layoutLabel })
      }
    }
  })

  if (styled && appearance && !errors.length) errors.push(...appearanceProblems(mergeAppearance(opts.baseTheme, appearance)))
  if (errors.length) return { ok: false, errors }
  return { ok: true, applied: { layout: work.map((w) => w.block), appearance: styled ? appearance : null, changes } }
}
