import type { Field, Tab } from 'payload'

import { type AdminLanguage, msg, tr } from '@/lib/admin-i18n'
import { LINK_COLOR_LABELS, SHADOW_LABELS, TRANSFORM_LABELS, UNDERLINE_LABELS } from '@/lib/appearance'
import type { Theme } from '@/lib/theme'
import { DEFAULT_BUTTON, DEFAULT_CONTAINERS, DEFAULT_SPACING, LENGTH, SHADOW_KEYS, TRANSFORMS } from '@/lib/theme-tokens'

/**
 * «Mål og komponenter» in «Utseende for nettstedet»: page widths and side margins, section spacing,
 * buttons, cards and links, which the move measures on the old site (site-builder style). Each empty
 * field keeps site/theme.json's value, or the kit's own (shown as the placeholder).
 */

/** A validator for an optional text field: empty, or matching `re`. */
export const optional = (re: RegExp, message: string) => (v: unknown) => (v === null || v === undefined || v === '' || (typeof v === 'string' && re.test(v)) ? true : message)
export const LENGTH_HINT = msg('Skriv en lengde i px eller rem, for eksempel 1.25rem.')

/** «Tom: …» for a field whose default comes from site/theme.json, in both admin languages; `tail` is a dictionary text. */
export const from = (v: unknown, tail?: string): Record<AdminLanguage, string> => {
  const text = (lang: AdminLanguage) => {
    const head = v === undefined || v === null || v === '' ? tr('Tom: kitets standard.', lang) : tr('Tom: {value} (site/theme.json).', lang, { value: tr(String(v), lang) })
    return tail ? `${head} ${tr(tail, lang)}` : head
  }
  return { nb: text('nb'), en: text('en') }
}

type Group = Record<string, unknown> | undefined

/** A length field with theme.json's value, else the kit's, as the placeholder. */
const length = (name: string, label: string, base: Group, kit: Record<string, unknown>, width = '25%', description?: string): Field => ({
  name,
  type: 'text',
  label,
  validate: optional(LENGTH, LENGTH_HINT),
  admin: { placeholder: String(base?.[name] ?? kit[name] ?? ''), width, ...(description ? { description } : {}) },
})

export const measuresTab = (base: Theme): Tab => {
  const c = base.containers as Group
  const sp = base.spacing as Group
  const b = base.button as Group
  const card = base.card as Group
  return {
    label: 'Mål og komponenter',
    description: 'Bredder, sidemarger, avstand mellom seksjoner, knapper, kort og lenker. Tomme felt bruker verdien som vises i feltet.',
    fields: [
      {
        name: 'containers',
        type: 'group',
        label: 'Bredder og marger',
        fields: [
          {
            type: 'row',
            fields: [
              length('text', 'Tekstbredde', c, DEFAULT_CONTAINERS, '33%', 'Lengste linje i brødtekst.'),
              length('content', 'Innholdsbredde', c, DEFAULT_CONTAINERS, '33%'),
              length('wide', 'Bred', c, DEFAULT_CONTAINERS, '33%', 'Store bilder og brede seksjoner.'),
            ],
          },
          { type: 'row', fields: [length('gutter', 'Sidemarg', c, DEFAULT_CONTAINERS, '50%', 'Fra nettbrett og opp.'), length('gutterMobile', 'Sidemarg på mobil', c, DEFAULT_CONTAINERS, '50%')] },
        ],
      },
      {
        name: 'spacing',
        type: 'group',
        label: 'Avstand mellom seksjoner',
        admin: { description: 'Valgene S, M, L og XL i hver blokks «Seksjonsoppsett».' },
        fields: [{ type: 'row', fields: (['s', 'm', 'l', 'xl'] as const).map((k) => length(k, k.toUpperCase(), sp, DEFAULT_SPACING)) }],
      },
      {
        name: 'button',
        type: 'group',
        label: 'Knapper',
        fields: [
          {
            type: 'row',
            fields: [
              length('paddingX', 'Luft på sidene', b, DEFAULT_BUTTON),
              length('paddingY', 'Luft over og under', b, DEFAULT_BUTTON),
              length('borderWidth', 'Kantlinje', b, DEFAULT_BUTTON),
              {
                name: 'weight',
                type: 'number',
                label: 'Tykkelse',
                min: 100,
                max: 900,
                validate: (v: unknown) => v === null || v === undefined || (Number.isInteger(v) && (v as number) % 100 === 0 && (v as number) >= 100 && (v as number) <= 900) || msg('Velg 100, 200 … 900.'),
                admin: { placeholder: String(b?.weight ?? DEFAULT_BUTTON.weight), step: 100, width: '25%' },
              },
            ],
          },
          {
            name: 'transform',
            type: 'select',
            label: 'Bokstaver',
            options: TRANSFORMS.map((v) => ({ value: v, label: TRANSFORM_LABELS[v] })),
            admin: { description: from(b?.transform && TRANSFORM_LABELS[b.transform as keyof typeof TRANSFORM_LABELS]), width: '50%' },
          },
        ],
      },
      {
        name: 'card',
        type: 'group',
        label: 'Kort',
        fields: [
          {
            type: 'row',
            fields: [
              length('radius', 'Hjørner', card, { radius: base.radius.card }, '33%', 'Tom: «Kort og bilder» under Hjørner.'),
              length('borderWidth', 'Kantlinje', card, { borderWidth: '0px' }, '33%'),
              {
                name: 'shadow',
                type: 'select',
                label: 'Skygge',
                options: SHADOW_KEYS.map((v) => ({ value: v, label: SHADOW_LABELS[v] })),
                admin: { description: from(card?.shadow && SHADOW_LABELS[card.shadow as keyof typeof SHADOW_LABELS]), width: '33%' },
              },
            ],
          },
        ],
      },
      {
        name: 'link',
        type: 'group',
        label: 'Lenker i løpende tekst',
        fields: [
          {
            type: 'row',
            fields: [
              {
                name: 'underline',
                type: 'select',
                label: 'Strek under',
                options: (['yes', 'no'] as const).map((v) => ({ value: v, label: UNDERLINE_LABELS[v] })),
                admin: { description: from(base.link?.underline === undefined ? undefined : UNDERLINE_LABELS[base.link.underline ? 'yes' : 'no']), width: '50%' },
              },
              {
                name: 'color',
                type: 'select',
                label: 'Farge',
                options: (['brand', 'text'] as const).map((v) => ({ value: v, label: LINK_COLOR_LABELS[v] })),
                admin: { description: from(base.link?.color && LINK_COLOR_LABELS[base.link.color]), width: '50%' },
              },
            ],
          },
        ],
      },
    ],
  }
}
