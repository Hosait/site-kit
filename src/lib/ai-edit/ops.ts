import Ajv, { type ValidateFunction } from 'ajv'

import { COLOR_VARS } from '@/lib/theme'
import { HEADER_LAYOUTS } from '@/lib/theme-tokens'
import { BUTTON_SHAPES } from '@/lib/visual-editor/style'
import type { EditorConfig } from '@/lib/visual-editor/schema'
import { msg } from '@/lib/admin-i18n'

/**
 * What the model may answer for «Beskriv endringen»: a short summary and a list of typed ops on the
 * page's blocks and the site's style tokens. No HTML and no free-form layout. Sections are numbered
 * as in the page the model is shown (1 = first), and paths are dot paths in a block
 * ("heading", "items.2.label", "section.spaceTop").
 */
export type Scalar = string | number | boolean
export type AiOp =
  | { op: 'setText'; block: number; path: string; text: string }
  | { op: 'setOption'; block: number; path: string; value: Scalar }
  | { op: 'removeItem'; block: number; path: string }
  | { op: 'addBlock'; blockType: string; after: number; values: { path: string; value: Scalar }[] }
  | { op: 'removeBlock'; block: number }
  | { op: 'moveBlock'; block: number; after: number }
  | { op: 'setColor'; token: string; value: string }
  | { op: 'setButtonShape'; value: string }
  | { op: 'setHeaderLayout'; value: string }
export type AiPatch = { summary: string; ops: AiOp[] }

export const MAX_OPS = 40
export const COLOR_TOKENS = Object.keys(COLOR_VARS)

/** Blocks that need a person's choice to work (a saved section, a form, free placement, nested columns). */
const NOT_ADDABLE = new Set(['globalSection', 'formBlock', 'freeform', 'columns'])
export const addableBlocks = (cfg: EditorConfig): string[] => cfg.library.filter((slug) => !NOT_ADDABLE.has(slug))

// Structured outputs accept objects only with every key required and additionalProperties false,
// and no length or range limits; those are checked in code (apply.ts).
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const str = { type: 'string' }
const int = { type: 'integer' }
const scalar = { anyOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }] }
const oneOf = (values: readonly string[]) => ({ type: 'string', enum: [...values] })

/** The JSON schema of an answer: sent to the model as its output format, and checked again here. */
export function patchSchema(addable: readonly string[]) {
  return obj({
    summary: str,
    ops: {
      type: 'array',
      items: {
        anyOf: [
          obj({ op: { const: 'setText' }, block: int, path: str, text: str }),
          obj({ op: { const: 'setOption' }, block: int, path: str, value: scalar }),
          obj({ op: { const: 'removeItem' }, block: int, path: str }),
          obj({ op: { const: 'addBlock' }, blockType: oneOf(addable), after: int, values: { type: 'array', items: obj({ path: str, value: scalar }) } }),
          obj({ op: { const: 'removeBlock' }, block: int }),
          obj({ op: { const: 'moveBlock' }, block: int, after: int }),
          obj({ op: { const: 'setColor' }, token: oneOf(COLOR_TOKENS), value: str }),
          obj({ op: { const: 'setButtonShape' }, value: oneOf(BUTTON_SHAPES.map((s) => s.value)) }),
          obj({ op: { const: 'setHeaderLayout' }, value: oneOf(HEADER_LAYOUTS) }),
        ],
      },
    },
  })
}

const ajv = new Ajv({ allErrors: false, strict: false })
const compiled = new WeakMap<object, ValidateFunction>()

/** The model's text as a patch, or why it is not one. A local model may wrap the JSON in a code fence. */
export function parsePatch(text: string, schema: object): { ok: true; patch: AiPatch } | { ok: false; error: string } {
  let data: unknown
  try {
    data = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch {
    return { ok: false, error: msg('AI-svaret var ikke gyldig JSON.') }
  }
  return checkPatch(data, schema)
}

/** A patch already parsed (the model's JSON, or an AI tool's arguments over the site MCP), or why it is not one. */
export function checkPatch(data: unknown, schema: object): { ok: true; patch: AiPatch } | { ok: false; error: string } {
  let check = compiled.get(schema)
  if (!check) compiled.set(schema, (check = ajv.compile(schema)))
  if (!check(data)) return { ok: false, error: msg('AI-svaret fulgte ikke formatet ({detail}).', { detail: `${check.errors?.[0]?.instancePath || '/'} ${check.errors?.[0]?.message ?? ''}` }) }
  const patch = data as AiPatch
  if (patch.ops.length > MAX_OPS) return { ok: false, error: msg('AI-svaret hadde {n} endringer; høyst {max} går i ett forslag.', { n: patch.ops.length, max: MAX_OPS }) }
  return { ok: true, patch }
}
