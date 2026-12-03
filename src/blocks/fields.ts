import type { Field } from 'payload'

import { richTextEditor } from '@/fields/richText'
import { msg } from '@/lib/admin-i18n'

/** Fields several block configs share (configs.ts and moreBlocks.ts both import them). */

/** Bakgrunnsfarge for en seksjon; fargene kommer fra site/theme.json. */
export const background: Field = {
  name: 'background',
  type: 'select',
  label: 'Bakgrunn',
  defaultValue: 'none',
  options: [
    { label: 'Ingen', value: 'none' },
    { label: 'Lys grå', value: 'muted' },
    { label: 'Lys merkefarge', value: 'tint' },
    { label: 'Mørk', value: 'dark' },
    { label: 'Merkefarge', value: 'brand' },
  ],
}

export const heading: Field = { name: 'heading', type: 'text', label: 'Overskrift' }

/** An https address (map and newsletter embeds go into an iframe, so nothing else is accepted). */
export function validateHttpsUrl(value: unknown): true | string {
  if (value === null || value === undefined || value === '') return true
  try {
    if (typeof value === 'string' && new URL(value).protocol === 'https:') return true
  } catch {
    // falls through to the message
  }
  return msg('Adressen må begynne med https://.')
}

/** The networks a call to action can link to, with the names screen readers hear. */
export const SOCIAL_NETWORKS = { linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube', x: 'X' } as const

/** A call to action's round social links and a form behind a button (e.g. a newsletter sign-up). */
export const ctaExtras: Field[] = [
  {
    name: 'social',
    type: 'array',
    label: 'Sosiale medier',
    admin: { description: 'Runde ikoner under teksten.' },
    fields: [
      {
        name: 'network',
        type: 'select',
        label: 'Nettverk',
        required: true,
        options: Object.entries(SOCIAL_NETWORKS).map(([value, label]) => ({ label, value })),
      },
      { name: 'url', type: 'text', label: 'Adresse', required: true, validate: validateHttpsUrl },
    ],
  },
  {
    name: 'form',
    type: 'relationship',
    relationTo: 'forms',
    label: 'Skjema bak en knapp',
    admin: { description: 'For eksempel påmelding til nyhetsbrev. Skjemaet åpner seg når besøkende trykker på knappen.' },
  },
  {
    name: 'formLabel',
    type: 'text',
    label: 'Tekst på knappen',
    admin: { condition: (_, s) => Boolean(s?.form) },
  },
]

/** A video's optional text and tags, and where they go: under the video, or beside it with the heading. */
export const videoExtras: Field[] = [
  { name: 'richText', type: 'richText', editor: richTextEditor, label: 'Tekst' },
  { name: 'tags', type: 'text', label: 'Stikkord', admin: { description: 'Skill med komma, f.eks. «Kvinner, India»' } },
  {
    name: 'layout',
    type: 'select',
    label: 'Oppsett',
    defaultValue: 'wide',
    options: [
      { label: 'Video i full bredde, tekst under', value: 'wide' },
      { label: 'Video til venstre, overskrift og tekst ved siden av', value: 'beside' },
    ],
    admin: { description: 'Står videoen øverst på siden med tekst ved siden av, blir overskriften sidens tittel.' },
  },
]
