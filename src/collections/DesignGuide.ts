import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { hiddenUnless } from '@/lib/admin-nav'
import { changedFieldNames } from '@/lib/editorial/audit'
import { NOTE_KEYS, type NoteKey } from '@/lib/design-guide/types'
import { SINGLE_SITE } from '@/lib/sites'
import type { User } from '@/payload-types'
import { canChangeAppearance } from './Appearance'

/**
 * «Designmanual»: the site's design rules for editors and for the people moving the site. The values
 * (colours, type, spacing …) are the live theme («Utseende for nettstedet»); this global keeps what
 * the move measured on the old site (original), an introduction, notes per part and do/don't rules.
 * The admin shows it as a manual with inline editing (src/components/admin/design-guide).
 */

const NOTE_LABELS: Record<NoteKey, string> = {
  colors: 'Farger',
  typography: 'Skrift',
  spacing: 'Avstand',
  layout: 'Layout og marger',
  components: 'Komponenter',
  logo: 'Logo og bilder',
}

const auditDesignGuide: GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
  const changedFields = changedFieldNames(previousDoc, doc).filter((f) => f !== 'globalType')
  if (!changedFields.length) return doc
  await req.payload.create({
    collection: 'content-audit-log',
    data: { collection: 'design-guide', docId: 'global', docTitle: 'Designmanual', site: null, operation: 'update', changedFields, user: req.user?.id ?? null, actor: req.user?.email ?? 'system' },
    overrideAccess: true,
    req,
  })
  return doc
}

export const DesignGuide: GlobalConfig = {
  slug: 'design-guide',
  label: 'Designmanual',
  admin: {
    group: 'Utforming',
    hidden: hiddenUnless.editor,
    description: 'Fargene, skriftene, avstandene og reglene for nettstedet, sammenlignet med det gamle nettstedet.',
    components: { views: { edit: { root: { Component: '/components/admin/design-guide/DesignGuideView#DesignGuideView' } } } },
  },
  access: {
    read: ({ req: { user } }) => Boolean(user),
    // Same rule as the look itself: the manual edits «Utseende for nettstedet» too.
    update: ({ req: { user } }) => canChangeAppearance(user as User | null, SINGLE_SITE),
  },
  hooks: { afterChange: [auditDesignGuide] },
  fields: [
    { name: 'original', type: 'json', label: 'Målt på det gamle nettstedet', admin: { readOnly: true } },
    { name: 'intro', type: 'textarea', label: 'Innledning' },
    { name: 'notes', type: 'group', label: 'Notater', fields: NOTE_KEYS.map((key) => ({ name: key, type: 'textarea' as const, label: NOTE_LABELS[key] })) },
    {
      name: 'rules',
      type: 'array',
      label: 'Regler',
      labels: { singular: 'Regel', plural: 'Regler' },
      maxRows: 60,
      fields: [
        {
          name: 'kind',
          type: 'select',
          label: 'Type',
          required: true,
          defaultValue: 'do',
          options: [
            { value: 'do', label: 'Gjør' },
            { value: 'dont', label: 'Unngå' },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Regel', required: true },
      ],
    },
  ],
}
