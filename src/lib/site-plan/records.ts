/**
 * What the last plan import wrote, one record per plan item: the document it became, a fingerprint
 * of the item (and of its file, for media and documents) and the document's `updatedAt` after the
 * import. A sync import compares against these and writes only what differs.
 */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import type { Payload } from 'payload'

export const RECORDS = 'plan-records' as const

/** Bump when the importer writes the same plan item differently, so the next sync applies every item again. */
export const IMPORT_VERSION = 1

type Row = { id?: number; target: string; ref: string; doc: number; hash: string; fileHash?: string | null; docUpdatedAt?: string | null }

export type Decision = {
  target: string
  ref: string
  hash: string
  fileHash?: string
  /** new: no live document yet; changed: update it in place; same: leave it. */
  status: 'new' | 'changed' | 'same'
  id?: number
  /** Only for media and documents: the file has to be uploaded again. */
  fileChanged: boolean
}

/** JSON with sorted keys, so the same item always gives the same fingerprint. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(v)
}

const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')

export const fingerprint = (item: unknown) => sha(`${IMPORT_VERSION}:${stable(item)}`)

/** The file's own bytes, or the address of a file the import downloads. */
export const fileFingerprint = async (source: string, localPath?: string) => sha(localPath ? await readFile(localPath) : source)

const key = (target: string, ref: string) => `${target}\u0000${ref}`

/**
 * Loads the records and the live documents of `collections` (sync only; otherwise every item is new).
 * Every item is written again (`force`) when a record's document is gone, or when the importer deletes
 * documents that had no record: an unchanged item may point at a document that is not there any more.
 */
export async function planRecords(payload: Payload, collections: readonly string[], sync: boolean) {
  const rows = new Map<string, Row>()
  const live = new Map<string, Map<number, string>>()
  const unrecorded: [string, number[]][] = []
  if (sync) {
    for (const r of (await payload.find({ collection: RECORDS as never, pagination: false, depth: 0, limit: 0 })).docs as unknown as Row[]) {
      rows.set(key(r.target, r.ref), r)
    }
    for (const c of collections) {
      const docs = (await payload.find({ collection: c as never, pagination: false, depth: 0, limit: 0, select: { updatedAt: true } as never })).docs as unknown as { id: number; updatedAt?: string }[]
      live.set(c, new Map(docs.map((d) => [d.id, String(d.updatedAt)])))
    }
    const recorded = new Set([...rows.values()].map((r) => key(r.target, String(r.doc))))
    for (const c of collections) {
      const ids = [...live.get(c)!.keys()].filter((id) => !recorded.has(key(c, String(id))))
      if (ids.length) unrecorded.push([c, ids])
    }
  }
  let force = [...rows.values()].some((r) => !live.get(r.target)?.has(r.doc))
  const seen = new Set<string>()
  const counts = { written: 0, unchanged: 0, deleted: 0 }

  return {
    /** Documents without a record (made in the admin, or left by a run that stopped): a sync deletes them first. */
    unrecorded,
    counts,

    /** Write every item again; see above. */
    force() {
      force = true
    },

    /** Takes an unrecorded document as a plan item's, unless that item has one; the next decide updates it in place. */
    adopt(target: string, ref: string, doc: number) {
      if (!rows.has(key(target, ref))) rows.set(key(target, ref), { target, ref, doc, hash: '', docUpdatedAt: null })
    },

    decide(target: string, ref: string, item: unknown, fileHash?: string): Decision {
      seen.add(key(target, ref))
      const hash = fingerprint(item)
      const row = rows.get(key(target, ref))
      const updatedAt = row && live.get(target)?.get(row.doc)
      if (!row || updatedAt === undefined) return { target, ref, hash, fileHash, status: 'new', fileChanged: true }
      const edited = updatedAt !== row.docUpdatedAt
      const fileChanged = fileHash !== undefined && (edited || row.fileHash !== fileHash)
      const same = !force && !edited && !fileChanged && row.hash === hash
      return { target, ref, hash, fileHash, status: same ? 'same' : 'changed', id: row.doc, fileChanged }
    },

    /** Called once the item's last write is done; the document's `updatedAt` then tells later edits apart. */
    async record(d: Decision, doc: number) {
      if (d.status === 'same') {
        counts.unchanged++
        return
      }
      counts.written++
      const current = (await payload.findByID({ collection: d.target as never, id: doc, depth: 0, select: { updatedAt: true } as never })) as { updatedAt?: string }
      const data = { target: d.target, ref: d.ref, doc, hash: d.hash, fileHash: d.fileHash ?? null, docUpdatedAt: current.updatedAt ?? null }
      const row = rows.get(key(d.target, d.ref))
      if (row?.id) await payload.update({ collection: RECORDS as never, id: row.id, data: data as never })
      else rows.set(key(d.target, d.ref), { ...data, id: ((await payload.create({ collection: RECORDS as never, data: data as never })) as unknown as { id: number }).id })
    },

    /** Records of items that are no longer in the plan, by collection: their documents go too. */
    stale(): Map<string, Row[]> {
      const out = new Map<string, Row[]>()
      for (const [k, r] of rows) if (!seen.has(k)) out.set(r.target, [...(out.get(r.target) ?? []), r])
      return out
    },

    forget(r: Row) {
      rows.delete(key(r.target, r.ref))
      counts.deleted++
    },
  }
}

export type PlanRecords = Awaited<ReturnType<typeof planRecords>>
