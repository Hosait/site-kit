import type { AppearanceData } from '@/lib/appearance'
import type { Theme } from '@/lib/theme'
import type { EditorConfig } from '@/lib/visual-editor/schema'

import { applyPatch, type Applied, type Block } from './apply'
import { parsePatch, patchSchema } from './ops'
import { pageView, systemPrompt, userMessage } from './prompt'
import type { ModelUsage } from './usage'

/** A model behind «Beskriv endringen»: Claude, a local Ollama model, or a fake one in tests. */
export type ModelReply = { text: string; usage: ModelUsage; stop: 'end' | 'max_tokens' | 'refusal' }
export type AiModel = { complete(req: { system: string; user: string; schema: object; maxTokens: number }): Promise<ModelReply> }

export const MAX_REQUEST = 1000
export const MAX_PAGE_CHARS = 120_000
export const MAX_OUTPUT_TOKENS = 8000

export type ProposeInput = {
  model: AiModel
  cfg: EditorConfig
  layout: Block[]
  request: string
  locale: string
  localeLabel: string
  canStyle: boolean
  appearance: AppearanceData | null
  baseTheme: Theme
  addable: readonly string[]
}
export type Proposal =
  | { ok: true; summary: string; applied: Applied; usage: ModelUsage }
  | { ok: false; error: string; errors?: string[]; summary?: string; usage: ModelUsage | null }

/** Asks the model for a patch and checks it. Nothing is saved here: the caller saves the result as a draft. */
export async function propose(input: ProposeInput): Promise<Proposal> {
  const request = input.request.trim()
  if (!request) return { ok: false, error: 'Skriv hva du vil endre.', usage: null }
  if (request.length > MAX_REQUEST) return { ok: false, error: `Beskrivelsen kan være høyst ${MAX_REQUEST} tegn.`, usage: null }
  const page = pageView(input.layout, input.cfg)
  if (page.length > MAX_PAGE_CHARS) return { ok: false, error: 'Siden er for stor for et AI-forslag.', usage: null }

  const schema = patchSchema(input.addable)
  const reply = await input.model.complete({
    system: systemPrompt(input.cfg, input.addable),
    user: userMessage(page, request, input),
    schema,
    maxTokens: MAX_OUTPUT_TOKENS,
  })
  const usage = reply.usage
  if (reply.stop === 'refusal') return { ok: false, error: 'AI-tjenesten ville ikke lage dette forslaget.', usage }
  if (reply.stop === 'max_tokens') return { ok: false, error: 'Forslaget ble for stort. Del endringen opp i mindre deler.', usage }

  const parsed = parsePatch(reply.text, schema)
  if (!parsed.ok) return { ok: false, error: parsed.error, usage }
  const { summary } = parsed.patch
  const result = applyPatch(input.layout, parsed.patch, input.cfg, input)
  if (!result.ok) return { ok: false, error: 'Forslaget kunne ikke brukes, så ingenting ble endret.', errors: result.errors, summary, usage }
  return { ok: true, summary, applied: result.applied, usage }
}
