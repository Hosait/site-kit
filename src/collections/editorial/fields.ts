import type { Field } from 'payload'

import { WORKFLOW_LABELS, WORKFLOW_STATES } from '@/lib/editorial/workflow'

const nobody = () => false

/**
 * Fields of a collection with drafts. `workflow` and `submittedBy` change only through the
 * workflow endpoint (endpoint.ts), never by a save, so nobody can approve their own text by
 * sending the field; `editorial` is the sidebar panel with the approval buttons and comments.
 */
export const editorialFields = (): Field[] => [
  {
    // Payload adds `_status` to a collection with drafts and merges a field of the same name into it
    // (mergeBaseFields), so the values, label and database column stay Payload's. This only gives its
    // list column one status: published or not, with unpublished changes, and the approval state.
    name: '_status',
    type: 'select',
    // Without a label Payload names the column after the field («_status») before it merges its own.
    label: 'Status',
    // Empty: the merge adds these to Payload's own options (draft, published) instead of replacing them.
    options: [],
    admin: { components: { Cell: '/components/admin/ListCells#StatusCell' } },
  },
  {
    name: 'workflow',
    type: 'select',
    label: 'Godkjenning',
    defaultValue: 'draft',
    index: true,
    options: WORKFLOW_STATES.map((value) => ({ value, label: WORKFLOW_LABELS[value] })),
    access: { create: nobody, update: nobody },
    admin: { hidden: true, components: { Cell: '/components/admin/ListCells#WorkflowCell' } },
  },
  {
    name: 'submittedBy',
    type: 'relationship',
    relationTo: 'users',
    label: 'Sendt til godkjenning av',
    access: { create: nobody, update: nobody },
    admin: { hidden: true },
  },
  {
    name: 'editorial',
    type: 'ui',
    admin: { position: 'sidebar', disableListColumn: true, components: { Field: '/components/admin/EditorialPanel#EditorialPanel' } },
  },
]
