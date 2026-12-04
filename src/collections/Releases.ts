import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { belongsToSite, canPublish, editorOfSite, memberOfSite } from '@/access/siteAccess'
import { msg } from '@/lib/admin-i18n'
import { RELEASE_COLLECTIONS, RELEASE_STATUSES, RELEASE_STATUS_TEXT, RELEASE_TASK, statusAfterSave, type ReleaseStatus } from '@/lib/releases'
import { DEFAULT_SITE, SINGLE_SITE, SITE_OPTIONS } from '@/lib/sites'
import type { User } from '@/payload-types'

import { publishReleaseEndpoint, releaseItemsEndpoint } from './releases/publish'

/**
 * «Utgivelser»: drafts that go live together — a new page, the menu that links to it and a shared
 * section — published at once with «Publiser utgivelsen nå» or at a set time. Each document keeps
 * its own draft; the release only says which ones. Editors put a release together; publishing it,
 * or setting the time, needs the publish right, and so does changing a release that is planned.
 */
const sameTime = (a: unknown, b: unknown) => (a ? new Date(String(a)).getTime() : null) === (b ? new Date(String(b)).getTime() : null)

const prepare: CollectionBeforeChangeHook = ({ data, originalDoc, operation, req }) => {
  // Publishing writes the outcome itself (src/collections/releases/publish.ts).
  if (req.context.releasePublished) return data
  const user = req.user as User | null
  const before = originalDoc?.status as ReleaseStatus | undefined
  if (before === 'published') throw new APIError(msg('Utgivelsen er publisert og kan ikke endres. Lag en ny.'), 400)
  if (operation === 'create') {
    data.site = SINGLE_SITE ? DEFAULT_SITE : data.site
    if (user && !belongsToSite(user, data.site, SINGLE_SITE)) throw new APIError(msg('Du kan bare lage utgivelser for ditt eget nettsted.'), 403)
  } else data.site = originalDoc?.site

  const publisher = !user || canPublish(user)
  const timeChanged = !sameTime(data.publishAt, originalDoc?.publishAt)
  if (!publisher && (before === 'scheduled' || (data.publishAt && timeChanged)))
    throw new APIError(msg('Bare de som kan publisere, kan planlegge en utgivelse eller endre en som er planlagt.'), 403)
  if (data.publishAt && timeChanged) {
    if (new Date(data.publishAt).getTime() <= Date.now()) throw new APIError(msg('Tidspunktet har passert. Velg et tidspunkt fram i tid.'), 400)
    data.scheduledBy = user?.id ?? null
  }
  data.status = statusAfterSave(before, data.publishAt)
  return data
}

/** A new time queues the job that publishes it then; a job for an older time finds it moved and does nothing. */
const schedule: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  if (req.context.releasePublished || doc.status !== 'scheduled') return doc
  if (previousDoc?.status === 'scheduled' && sameTime(doc.publishAt, previousDoc?.publishAt)) return doc
  await req.payload.jobs.queue({ task: RELEASE_TASK, input: { release: doc.id, at: doc.publishAt }, waitUntil: new Date(doc.publishAt), req })
  return doc
}

export const Releases: CollectionConfig = {
  slug: 'releases',
  labels: { singular: 'Utgivelse', plural: 'Utgivelser' },
  access: { read: memberOfSite, create: editorOfSite, update: editorOfSite, delete: editorOfSite },
  admin: {
    group: 'Innhold',
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'publishAt', 'updatedAt'],
    description: 'Endringer som skal ut samtidig: en side, menyen og innstillingene publiseres sammen, nå eller til et tidspunkt.',
  },
  defaultSort: '-updatedAt',
  endpoints: [publishReleaseEndpoint, releaseItemsEndpoint],
  fields: [
    { name: 'title', type: 'text', label: 'Navn', required: true },
    {
      name: 'items',
      type: 'relationship',
      label: 'Innhold',
      relationTo: [...RELEASE_COLLECTIONS],
      hasMany: true,
      admin: { description: 'Sider, artikler, meny og innstillinger og delte seksjoner. Hver av dem har sitt eget utkast; utgivelsen publiserer dem samtidig.' },
    },
    { name: 'appearance', type: 'checkbox', label: 'Ta med utseendet for nettstedet', defaultValue: false },
    {
      name: 'publishAt',
      type: 'date',
      label: 'Publiser',
      admin: { date: { pickerAppearance: 'dayAndTime' }, description: 'Tomt: publiser når du vil med «Publiser utgivelsen nå». Med et tidspunkt publiseres utgivelsen da.' },
    },
    {
      name: 'panel',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '/components/admin/releases/ReleasePanel#ReleasePanel' } },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Status',
      options: RELEASE_STATUSES.map((value) => ({ value, label: RELEASE_STATUS_TEXT[value] })),
      defaultValue: 'open',
      index: true,
      admin: { position: 'sidebar', readOnly: true },
    },
    { name: 'result', type: 'textarea', label: 'Siste resultat', admin: { position: 'sidebar', readOnly: true, condition: (data) => Boolean(data?.result) } },
    { name: 'publishedAt', type: 'date', label: 'Publisert', admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' }, condition: (data) => Boolean(data?.publishedAt) } },
    { name: 'publishedBy', type: 'relationship', relationTo: 'users', label: 'Publisert av', admin: { position: 'sidebar', readOnly: true, condition: (data) => Boolean(data?.publishedBy) } },
    { name: 'scheduledBy', type: 'relationship', relationTo: 'users', label: 'Planlagt av', admin: { position: 'sidebar', readOnly: true, condition: (data) => data?.status === 'scheduled' } },
    { name: 'site', type: 'select', label: 'Nettsted', options: SITE_OPTIONS, index: true, admin: { hidden: SINGLE_SITE } },
  ],
  hooks: { beforeChange: [prepare], afterChange: [schedule] },
  timestamps: true,
}
