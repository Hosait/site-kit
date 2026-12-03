import Anthropic from '@anthropic-ai/sdk'

import type { AiModel, ModelReply } from './propose'
import type { AiSetup } from './usage'
import { msg } from '@/lib/admin-i18n'

/**
 * The model calls. Server only: the Anthropic key stays in the server's environment. Errors become
 * short Norwegian messages for the editor; the details go to the server log, never the page text.
 */

function anthropicModel(model: string): AiModel {
  let client: Anthropic | null = null
  return {
    async complete({ system, user, schema, maxTokens }) {
      client ??= new Anthropic({ maxRetries: 2, timeout: 60_000 })
      try {
        const res = await client.messages.create({
          model,
          max_tokens: maxTokens,
          // The rules and section types are the same for every request on a site: cached.
          system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
          messages: [{ role: 'user', content: user }],
          output_config: { effort: 'low', format: { type: 'json_schema', schema: schema as Record<string, unknown> } },
        })
        const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
        const stop: ModelReply['stop'] = res.stop_reason === 'refusal' ? 'refusal' : res.stop_reason === 'max_tokens' ? 'max_tokens' : 'end'
        const u = res.usage
        return { text, stop, usage: { inputTokens: u.input_tokens, outputTokens: u.output_tokens, cacheReadTokens: u.cache_read_input_tokens ?? 0, cacheWriteTokens: u.cache_creation_input_tokens ?? 0 } }
      } catch (e) {
        if (e instanceof Anthropic.APIError) console.error(`[ai-edit] Anthropic ${e.status ?? 'connection'} ${e.name}`)
        if (e instanceof Anthropic.RateLimitError) throw new Error(msg('AI-tjenesten har for mange forespørsler akkurat nå. Prøv igjen om litt.'))
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new Error(msg('AI-tjenesten godtar ikke nøkkelen på serveren.'))
        if (e instanceof Anthropic.APIConnectionError) throw new Error(msg('Fikk ikke kontakt med AI-tjenesten.'))
        if (e instanceof Anthropic.APIError) throw new Error(e.status ? msg('AI-tjenesten svarte med feil {status}.', { status: e.status }) : msg('AI-tjenesten svarte med en feil.'))
        throw e
      }
    },
  }
}

/** A local model in Ollama (/api/chat with the answer's JSON schema as `format`). */
function ollamaModel(model: string, baseUrl: string): AiModel {
  return {
    async complete({ system, user, schema, maxTokens }) {
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          format: schema,
          // The default context window would cut the section types off.
          options: { temperature: 0, num_predict: maxTokens, num_ctx: 32768 },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
        signal: AbortSignal.timeout(300_000),
      }).catch(() => null)
      if (!res?.ok) {
        console.error(`[ai-edit] Ollama ${res?.status ?? 'connection'}`)
        throw new Error(msg('Fikk ikke svar fra den lokale modellen.'))
      }
      const body = (await res.json()) as { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number; done_reason?: string }
      return {
        text: body.message?.content ?? '',
        stop: body.done_reason === 'length' ? 'max_tokens' : 'end',
        usage: { inputTokens: body.prompt_eval_count ?? 0, outputTokens: body.eval_count ?? 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      }
    },
  }
}

export const modelFor = (setup: AiSetup): AiModel =>
  setup.provider === 'anthropic' ? anthropicModel(setup.model) : ollamaModel(setup.model, setup.baseUrl ?? 'http://localhost:11434')
