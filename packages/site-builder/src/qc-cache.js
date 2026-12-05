// qc.cache.json: the screenshots qc took before, so the next round takes only what changed. The old
// site's pages are captured once (a capture missing pictures is never kept); a new page again only
// when its HTML (inline scripts aside, which a framework rewrites on every build) or the masks
// changed. Scores are kept for pairs of captures already compared.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// Raise when a capture or score would come out differently for the same page.
const VERSION = 1
const FILE = 'qc.cache.json'

export const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16)

/** The new page's HTML as it bears on its look: without the inline scripts' contents. */
export function fingerprint(html) {
  return hash(String(html).replace(/(<script\b(?![^>]*\bsrc=)[^>]*>)[\s\S]*?(<\/script>)/gi, '$1$2'))
}

export function readCache(out) {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(out, FILE), 'utf8'))
    if (c?.version === VERSION && c.old && c.new && c.scores) return c
  } catch {}
  return { version: VERSION, old: {}, new: {}, scores: {} }
}

export function writeCache(out, cache) {
  fs.writeFileSync(path.join(out, FILE), JSON.stringify(cache))
}

/** A kept capture, when it was taken the same way (`same`: fields that must match) and its file is still there. */
export function kept(cache, side, key, same, out) {
  const e = cache[side][key]
  if (!e || Object.entries(same).some(([k, v]) => e[k] !== v)) return null
  return fs.existsSync(path.join(out, e.file)) ? e : null
}
