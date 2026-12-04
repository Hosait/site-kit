import { createHash, randomBytes } from 'node:crypto'

import { KEY_DAYS } from './limits'

/**
 * Personal keys for the site MCP (/api/mcp). A key is `hsk_` and 32 random bytes; only its SHA-256
 * hash is stored (the key has full entropy, so a slow hash adds nothing) and it is shown once. A key
 * acts as the user who made it, with that user's role, and stops working after KEY_DAYS days.
 */
const KEY = /^Bearer\s+(hsk_[A-Za-z0-9_-]{43})$/

export const hashKey = (key: string): string => createHash('sha256').update(key).digest('hex')

export function newKey(now = new Date()): { key: string; prefix: string; hash: string; expiresAt: string } {
  const key = `hsk_${randomBytes(32).toString('base64url')}`
  return { key, prefix: key.slice(0, 12), hash: hashKey(key), expiresAt: new Date(now.getTime() + KEY_DAYS * 86_400_000).toISOString() }
}

/** The key in an `Authorization: Bearer …` header, or null. */
export function bearerKey(header: string | null | undefined): string | null {
  return KEY.exec(header?.trim() ?? '')?.[1] ?? null
}

export type KeyRow = { expiresAt?: string | null; revoked?: boolean | null }

/** Why a stored key may not be used now, or null when it may. */
export function keyProblem(row: KeyRow | null | undefined, now = new Date()): string | null {
  if (!row) return 'Unknown key.'
  if (row.revoked) return 'This key has been revoked. Make a new one in the admin.'
  if (!row.expiresAt || new Date(row.expiresAt).getTime() <= now.getTime()) return 'This key has expired. Make a new one in the admin.'
  return null
}
