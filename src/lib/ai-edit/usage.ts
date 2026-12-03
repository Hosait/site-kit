import { msg } from '@/lib/admin-i18n'
/**
 * Whether «Beskriv endringen» is on, which model serves it, and what it may cost. Pure (no SDK, no
 * Payload), so the admin view and the tests can use it.
 *
 * On only when site/config.ts has `ai: { enabled: true }` and the server has a model:
 * - AI_PROVIDER=anthropic with ANTHROPIC_API_KEY (paid per call; AI_MODEL, default claude-haiku-5-5),
 * - AI_PROVIDER=ollama for a local model (free; OLLAMA_URL, AI_MODEL, default qwen3.6:27b-mlx).
 */
export type AiSettings = { enabled: boolean; monthlyBudgetUsd: number; perUserPerHour: number }
export type ModelUsage = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number }
export type AiSetup = { provider: 'anthropic' | 'ollama'; model: string; label: string; baseUrl?: string }

export const aiSettings = (ai: Partial<AiSettings> | undefined): AiSettings => ({
  enabled: ai?.enabled === true,
  monthlyBudgetUsd: ai?.monthlyBudgetUsd ?? 5,
  perUserPerHour: ai?.perUserPerHour ?? 20,
})

/** US dollars per million tokens, Anthropic list prices for prompts up to 100K tokens (the page cap keeps them under). */
export const PRICES: Record<string, { input: number; output: number }> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
}

/** What a call cost: cache writes at 1.25×, cache reads at 0.1× the input price. A local model costs nothing. */
export function costUsd(setup: AiSetup, u: ModelUsage): number {
  if (setup.provider === 'ollama') return 0
  const p = PRICES[setup.model]
  return (u.inputTokens * p.input + u.cacheWriteTokens * p.input * 1.25 + u.cacheReadTokens * p.input * 0.1 + u.outputTokens * p.output) / 1e6
}

/** The model from the server's environment, or null: then the feature is off. An Anthropic model must have a price, or the cost cap could not work. */
export function aiSetup(env: Record<string, string | undefined> = process.env): AiSetup | null {
  if (env.AI_PROVIDER === 'anthropic' && env.ANTHROPIC_API_KEY) {
    const model = env.AI_MODEL || 'claude-haiku-5-5'
    return PRICES[model] ? { provider: 'anthropic', model, label: 'Claude (Anthropic)' } : null
  }
  if (env.AI_PROVIDER === 'ollama') {
    const model = env.AI_MODEL || 'qwen3.6:27b-mlx'
    return { provider: 'ollama', model, label: `en lokal modell (${model})`, baseUrl: env.OLLAMA_URL || 'http://localhost:11434' }
  }
  return null
}

export const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

/** Why a request must wait, or null. The cap is checked before each call, so one call may pass it by its own small cost. */
export function limitProblem(s: AiSettings, used: { lastHourByUser: number; spentThisMonthUsd: number }): string | null {
  if (used.lastHourByUser >= s.perUserPerHour) return msg('Du har bedt om {n} forslag den siste timen. Prøv igjen litt senere.', { n: s.perUserPerHour })
  if (used.spentThisMonthUsd >= s.monthlyBudgetUsd) return msg('Nettstedet har brukt opp AI-budsjettet for denne måneden.')
  return null
}
