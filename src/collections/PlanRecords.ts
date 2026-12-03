import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/siteAccess'

const nobody = () => false

/**
 * One row per plan item the last import wrote (src/lib/site-plan/records.ts): the document it became,
 * fingerprints of the item and its file, and the document's `updatedAt` after the import. «Oppdater
 * innhold» compares against these and writes only what changed. Only the importer writes them.
 */
export const PlanRecords: CollectionConfig = {
  slug: 'plan-records',
  labels: { singular: 'Importpost', plural: 'Importposter' },
  access: { read: adminOnly, create: nobody, update: nobody, delete: nobody },
  admin: { hidden: true },
  fields: [
    { name: 'target', type: 'text', required: true, index: true },
    { name: 'ref', type: 'text', required: true },
    { name: 'doc', type: 'number', required: true },
    { name: 'hash', type: 'text', required: true },
    { name: 'fileHash', type: 'text' },
    { name: 'docUpdatedAt', type: 'text' },
  ],
}
