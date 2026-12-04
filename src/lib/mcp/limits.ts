/** How long a key works, and how many one user may have in use (src/collections/AiKeys.ts). */
export const KEY_DAYS = 90
export const MAX_ACTIVE_KEYS = 5

/**
 * Calls per key for the site MCP, counted in memory: a restart forgets them, which only ever lets
 * a key do more for a minute. Enough for one server; the counts are a brake, not billing.
 */
export const PER_MINUTE = 60
export const PER_DAY = 2000

export function makeLimiter(perMinute = PER_MINUTE, perDay = PER_DAY) {
  const recent = new Map<string, number[]>()
  const daily = new Map<string, { day: string; n: number }>()
  /** Counts a call for `id`, or says why it must wait (and does not count it). */
  return (id: string, now = Date.now()): string | null => {
    const day = new Date(now).toISOString().slice(0, 10)
    const seen = daily.get(id)
    const today = seen?.day === day ? seen : { day, n: 0 }
    if (today.n >= perDay) return `At most ${perDay} calls a day per key. Try again tomorrow.`
    const minute = (recent.get(id) ?? []).filter((t) => t > now - 60_000)
    if (minute.length >= perMinute) return `At most ${perMinute} calls a minute per key. Wait a minute.`
    minute.push(now)
    recent.set(id, minute)
    daily.set(id, { day, n: today.n + 1 })
    return null
  }
}
