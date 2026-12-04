import type { CollectionConfig } from 'payload'

import { hiddenUnless } from '@/lib/admin-nav'
import { canCreateContent, deleteDraftContent, publishedOrLoggedIn, updateDraftContent } from '@/access/siteAccess'
import { workflowEndpoint } from '@/collections/editorial/endpoint'
import { editorialFields } from '@/collections/editorial/fields'
import { deleteComments, guardPublish, guardUnpublish, workflowOnChange } from '@/collections/editorial/hooks'
import { reusableBlocks } from '@/blocks/layouts'
import { siteColumn, siteField } from '@/fields/site'
import { revalidateDoc, revalidateDocDelete } from '@/lib/revalidate'

/**
 * Seksjoner som brukes på flere sider. En side peker på dem med blokken «Felles seksjon» og viser
 * den publiserte versjonen; når en felles seksjon publiseres, bygges sidene som bruker den på nytt
 * (cache-taggen `globalSections`, se src/lib/data.ts). Den kan ikke inneholde en annen felles seksjon.
 */
export const GlobalSections: CollectionConfig<'globalSections'> = {
  slug: 'globalSections',
  // Postgres names are limited to 63 characters; the version tables of every block (e.g. `enum__<table>_v_blocks_article_feed_section_space_bottom`) need the shorter name.
  dbName: 'gsections',
  labels: { singular: 'Felles seksjon', plural: 'Felles seksjoner' },
  access: {
    create: canCreateContent,
    delete: deleteDraftContent,
    read: publishedOrLoggedIn,
    update: updateDraftContent,
  },
  admin: {
    defaultColumns: ['title', ...siteColumn(), '_status', 'updatedAt'],
    description: 'Seksjoner som vises på flere sider, for eksempel en kontaktseksjon. Endre dem her, så endres alle sidene som bruker dem.',
    group: 'Utforming',
    hidden: hiddenUnless.member,
    listSearchableFields: ['title'],
    useAsTitle: 'title',
  },
  fields: [
    { name: 'title', type: 'text', label: 'Navn', required: true, admin: { description: 'Bare synlig i administrasjonen.' } },
    {
      name: 'layout',
      type: 'blocks',
      label: 'Seksjoner',
      labels: { singular: 'Seksjon', plural: 'Seksjoner' },
      blocks: reusableBlocks,
      localized: true,
      admin: { initCollapsed: true },
    },
    siteField(),
    ...editorialFields(),
  ],
  endpoints: [workflowEndpoint('globalSections')],
  hooks: {
    // Editors save drafts; publishing a shared section changes every page that uses it, so it is the publishers' (src/collections/editorial/hooks.ts).
    beforeChange: [guardPublish, workflowOnChange],
    afterChange: [guardUnpublish, revalidateDoc],
    afterDelete: [revalidateDocDelete, deleteComments],
  },
  versions: {
    drafts: { autosave: { interval: 400 }, schedulePublish: true },
    maxPerDoc: 50,
  },
}
