import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/siteAccess'

const nobody = () => false

/**
 * One row per «Beskriv endringen» request (src/collections/editorial/aiEdit.ts): who asked, on which
 * page, what came of it and what it cost. The rate limit and the monthly cost cap count these rows.
 * Append-only like the change log; only the endpoint writes them (local API).
 */
export const AiRequests: CollectionConfig = {
  slug: 'ai-requests',
  labels: { singular: 'AI-forslag', plural: 'AI-forslag' },
  access: { read: adminOnly, create: nobody, update: nobody, delete: nobody },
  admin: {
    group: 'Administrasjon',
    useAsTitle: 'request',
    defaultColumns: ['createdAt', 'actor', 'request', 'outcome', 'costUsd'],
    description: 'Forslag fra «Beskriv endringen» i den visuelle redigeringen: hvem som ba om hva, hva som ble lagret som utkast, og hva det kostet.',
  },
  defaultSort: '-createdAt',
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Bruker', index: true },
    { name: 'actor', type: 'text', label: 'Utført av' },
    { name: 'site', type: 'text', label: 'Nettsted', index: true },
    { name: 'page', type: 'relationship', relationTo: 'pages', label: 'Side' },
    { name: 'locale', type: 'text', label: 'Språk' },
    { name: 'request', type: 'textarea', label: 'Beskrivelse' },
    {
      name: 'outcome',
      type: 'select',
      label: 'Utfall',
      required: true,
      options: [
        { label: 'Lagret som utkast', value: 'applied' },
        { label: 'Ingen endring', value: 'nothing' },
        { label: 'Forslaget ble avvist', value: 'refused' },
        { label: 'Feil', value: 'failed' },
      ],
    },
    { name: 'summary', type: 'textarea', label: 'Svar' },
    { name: 'changes', type: 'json', label: 'Endringer' },
    { name: 'model', type: 'text', label: 'Modell' },
    { name: 'inputTokens', type: 'number', label: 'Tokens inn' },
    { name: 'outputTokens', type: 'number', label: 'Tokens ut' },
    { name: 'costUsd', type: 'number', label: 'Kostnad (USD)' },
  ],
}
