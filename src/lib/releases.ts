/**
 * «Utgivelser» (releases): several drafts published together, now or at a set time — a page, the
 * menu (site settings) and shared sections that belong together go live in one go, or not at all.
 * The collection is src/collections/Releases.ts; publishing is src/collections/releases/publish.ts.
 * Pure, so it is tested without a database.
 */
export const RELEASE_COLLECTIONS = ['pages', 'articles', 'site-settings', 'globalSections'] as const
export type ReleaseCollection = (typeof RELEASE_COLLECTIONS)[number]
export type ReleaseItem = { relationTo: ReleaseCollection; value: number | { id: number } }

export const RELEASE_STATUSES = ['open', 'scheduled', 'published', 'failed'] as const
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number]
export const RELEASE_STATUS_TEXT: Record<ReleaseStatus, string> = {
  open: 'Åpen',
  scheduled: 'Planlagt',
  published: 'Publisert',
  failed: 'Feilet',
}

/** What each kind of item is called in the release. */
export const RELEASE_ITEM_KINDS: Record<ReleaseCollection | 'appearance', string> = {
  pages: 'Side',
  articles: 'Artikkel',
  'site-settings': 'Meny og innstillinger',
  globalSections: 'Delt seksjon',
  appearance: 'Utseende for nettstedet',
}

/** The job that publishes a scheduled release (src/jobs/index.ts). */
export const RELEASE_TASK = 'publish-release'

export const isReleaseCollection = (v: unknown): v is ReleaseCollection => RELEASE_COLLECTIONS.includes(v as ReleaseCollection)
export const idOfItem = (item: ReleaseItem): number => (typeof item.value === 'object' ? item.value.id : item.value)
const same = (a: ReleaseItem, b: ReleaseItem) => a.relationTo === b.relationTo && idOfItem(a) === idOfItem(b)

/** The items with one more, as ids; a document already in the release is not added twice. */
export function withItem(items: ReleaseItem[] | null | undefined, item: ReleaseItem): ReleaseItem[] {
  const list = (items ?? []).map((i) => ({ relationTo: i.relationTo, value: idOfItem(i) }))
  return list.some((i) => same(i, item)) ? list : [...list, { relationTo: item.relationTo, value: idOfItem(item) }]
}

/** Whether a release lists the document. */
export const hasItem = (items: ReleaseItem[] | null | undefined, item: ReleaseItem): boolean => (items ?? []).some((i) => same(i, item))

/**
 * The status a save leaves: a time to publish makes it planned, no time makes it open. A published
 * release stays published; a failed one is open (or planned) again once saved, to be tried again.
 */
export function statusAfterSave(current: ReleaseStatus | null | undefined, publishAt: string | null | undefined): ReleaseStatus {
  if (current === 'published') return 'published'
  return publishAt ? 'scheduled' : 'open'
}
