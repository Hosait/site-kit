import { APIError, type Field, type GlobalAfterChangeHook, type GlobalBeforeChangeHook, type GlobalConfig } from 'payload'
import { revalidateTag } from 'next/cache'

import themeJson from '@site/theme.json'
import { hiddenUnless } from '@/lib/admin-nav'
import { canPublish, isAdmin } from '@/access/siteAccess'
import { appearanceProblems, ARTICLE_IMAGE_LABELS, ARTICLE_LAYOUT_LABELS, ARTICLE_RELATED_LABELS, COLOR_LABELS, FAMILY_LABELS, FOOTER_BOTTOM_LABELS, FOOTER_CONTACT_LABELS, FOOTER_LABELS, FOOTER_LAYOUT_LABELS, HEADER_LABELS, mergeAppearance, PAGE_TITLE_LABELS, type AppearanceData } from '@/lib/appearance'
import { changedFieldNames } from '@/lib/editorial/audit'
import { LOOK_LABELS, LOOKS, type LookBlock } from '@/lib/looks'
import { SINGLE_SITE } from '@/lib/sites'
import { COLOR_VARS, HEX, validateTheme, type ColorKey, type Theme } from '@/lib/theme'
import { ARTICLE_IMAGES, ARTICLE_LAYOUTS, ARTICLE_RELATED, FAMILIES, FOOTER_BOTTOMS, FOOTER_CONTACTS, FOOTER_LAYOUTS, FOOTER_TONES, HEADER_LAYOUTS, LENGTH, LINE_HEIGHT, MOTIONS, PAGE_TITLES, SIGNED_LENGTH, TRANSFORMS, TYPE_KEYS, type TypeKey } from '@/lib/theme-tokens'
import type { User } from '@/payload-types'
import { FONT_WEIGHT } from '@/lib/site-fonts'
import { type AdminLanguage, msg, tr, type Translate } from '@/lib/admin-i18n'

/**
 * «Utseende for nettstedet»: colours, corners, type, header, footer, page title, motion and block looks, changed in the
 * admin without a deploy. site/theme.json stays the default and shows as each field's placeholder;
 * an empty field keeps it. Saves are drafts (previewed on the site); publishing is refused while
 * text would be hard to read. Uploaded font files («Skriftfiler», src/collections/SiteFonts.ts)
 * take over a font slot from site/fonts.ts.
 */

/** One theme serves every site, so with several sites only an admin may change it. */
export const canChangeAppearance = (user: User | null, singleSite: boolean): boolean =>
  Boolean(user) && (singleSite ? canPublish(user) : isAdmin(user))

/** Refuses to publish a theme that fails the checks theme.json passes (format, contrast). */
export const appearanceGuard =
  (base: Theme): GlobalBeforeChangeHook =>
  async ({ data, req }) => {
    if (data?._status !== 'published') return data
    const t: Translate = (nb, vars) => tr(nb, req?.i18n?.language, vars)
    const problems = appearanceProblems(mergeAppearance(base, data as AppearanceData), t)
    if (problems.length) throw new APIError(t('Utseendet kan ikke publiseres: {problems}.', { problems: problems.join('; ') }), 400, null, true)
    return data
  }

const BASE = validateTheme(themeJson)

const optional = (re: RegExp, message: string) => (v: unknown) => (v === null || v === undefined || v === '' || (typeof v === 'string' && re.test(v)) ? true : message)
const LENGTH_HINT = msg('Skriv en lengde i px eller rem, for eksempel 1.25rem.')
/** «Tom: …» for a field whose default comes from site/theme.json, in both admin languages; `tail` is a dictionary text. */
const from = (v: unknown, tail?: string): Record<AdminLanguage, string> => {
  const text = (lang: AdminLanguage) => {
    const head = v === undefined || v === null || v === '' ? tr('Tom: kitets standard.', lang) : tr('Tom: {value} (site/theme.json).', lang, { value: tr(String(v), lang) })
    return tail ? `${head} ${tr(tail, lang)}` : head
  }
  return { nb: text('nb'), en: text('en') }
}

const colorFields: Field[] = (Object.keys(COLOR_VARS) as ColorKey[]).map((key) => ({
  name: key,
  type: 'text',
  label: COLOR_LABELS[key],
  validate: optional(HEX, msg('Skriv fargen som #rrggbb, for eksempel #34495a.')),
  admin: { placeholder: BASE.colors[key], width: '25%' },
}))

const TYPE_LABELS: Record<TypeKey, string> = {
  body: 'Brødtekst',
  display: 'Store titler',
  h2: 'Overskrift 2',
  h3: 'Overskrift 3',
  h4: 'Overskrift 4',
  h5: 'Overskrift 5',
  lead: 'Ingress',
  eyebrow: 'Liten tekst over overskrift',
  small: 'Liten tekst',
  figure: 'Nøkkeltall',
  title: 'Artikkeltittel',
}
const TRANSFORM_LABELS: Record<(typeof TRANSFORMS)[number], string> = {
  none: 'Som skrevet',
  uppercase: 'STORE BOKSTAVER',
  lowercase: 'små bokstaver',
  capitalize: 'Stor Forbokstav',
}

const typeGroup = (key: TypeKey): Field => {
  const t = BASE.typography?.[key] ?? {}
  return {
    name: key,
    type: 'group',
    label: TYPE_LABELS[key],
    fields: [
      {
        type: 'row',
        fields: [
          { name: 'size', type: 'text', label: 'Størrelse', validate: optional(LENGTH, LENGTH_HINT), admin: { placeholder: t.size, description: 'Fra nettbrett og opp.', width: '25%' } },
          { name: 'sizeMobile', type: 'text', label: 'Størrelse på mobil', validate: optional(LENGTH, LENGTH_HINT), admin: { placeholder: t.sizeMobile, width: '25%' } },
          { name: 'lineHeight', type: 'text', label: 'Linjehøyde', validate: optional(LINE_HEIGHT, msg('Skriv et tall som 1.4, eller en lengde i px eller rem.')), admin: { placeholder: t.lineHeight, width: '25%' } },
          { name: 'letterSpacing', type: 'text', label: 'Bokstavavstand', validate: optional(SIGNED_LENGTH, msg('Skriv en lengde i px, rem eller em, for eksempel -0.02em.')), admin: { placeholder: t.letterSpacing, width: '25%' } },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            name: 'weight',
            type: 'number',
            label: 'Tykkelse',
            min: 100,
            max: 900,
            validate: (v: unknown) => v === null || v === undefined || (Number.isInteger(v) && (v as number) % 100 === 0 && (v as number) >= 100 && (v as number) <= 900) || msg('Velg 100, 200 … 900.'),
            admin: { placeholder: t.weight ? String(t.weight) : undefined, step: 100, description: from(t.weight), width: '25%' },
          },
          { name: 'transform', type: 'select', label: 'Bokstaver', options: TRANSFORMS.map((v) => ({ value: v, label: TRANSFORM_LABELS[v] })), admin: { description: from(t.transform && TRANSFORM_LABELS[t.transform]), width: '25%' } },
          { name: 'family', type: 'select', label: 'Skrift', options: FAMILIES.map((v) => ({ value: v, label: FAMILY_LABELS[v] })), admin: { description: from(t.family && FAMILY_LABELS[t.family]), width: '25%' } },
        ],
      },
    ],
  }
}

/** A font slot: the files of one typeface (regular, italic, bold …), uploaded under «Skriftfiler». */
const fontSlot = (slot: (typeof FAMILIES)[number]): Field => ({
  name: slot,
  type: 'array',
  label: FAMILY_LABELS[slot],
  labels: { singular: 'Skriftfil', plural: 'Skriftfiler' },
  maxRows: 8,
  admin: { description: slot === 'text' ? 'Tom: skriften i site/fonts.ts.' : 'Tom: skriften i site/fonts.ts, ellers brødtekstskriften.' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'file', type: 'upload', relationTo: 'site-fonts', required: true, label: 'Fil', admin: { width: '50%' } },
        { name: 'weight', type: 'text', label: 'Tykkelse', defaultValue: '400', required: true, validate: optional(FONT_WEIGHT, msg('Skriv 400, 700 osv., eller 100 900 for en variabel skrift.')), admin: { width: '25%' } },
        { name: 'style', type: 'select', label: 'Stil', defaultValue: 'normal', required: true, options: [{ value: 'normal', label: 'Vanlig' }, { value: 'italic', label: 'Kursiv' }], admin: { width: '25%' } },
      ],
    },
  ],
})

const MOTION_LABELS: Record<(typeof MOTIONS)[number], string> = { none: 'Ingen', fade: 'Seksjoner toner inn' }
const BLOCK_LABELS: Record<LookBlock, string> = { stats: 'Nøkkeltall', articleFeed: 'Artikkelstrøm', logoWall: 'Logovegg', cards: 'Kort', imageGrid: 'Bildegalleri', facts: 'Faktaboks', childPages: 'Undersider' }

const revalidateAppearance: GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
  try {
    revalidateTag('appearance', { expire: 0 })
  } catch {
    // Outside a Next request (scripts, migrations) there is no cache to clear.
  }
  const changedFields = changedFieldNames(previousDoc, doc).filter((f) => f !== 'globalType')
  if (changedFields.length || doc._status === 'published') {
    await req.payload.create({
      collection: 'content-audit-log',
      data: {
        collection: 'appearance',
        docId: 'global',
        docTitle: 'Utseende for nettstedet',
        site: null,
        operation: doc._status === 'published' ? 'publish' : 'update',
        changedFields,
        user: req.user?.id ?? null,
        actor: req.user?.email ?? 'system',
      },
      overrideAccess: true,
      req,
    })
  }
  return doc
}

export const Appearance: GlobalConfig = {
  slug: 'appearance',
  label: 'Utseende for nettstedet',
  admin: {
    group: 'Utforming',
    hidden: hiddenUnless.editor,
    description: 'Farger, skrift, topp og blokkenes standardutseende for hele nettstedet. Tomme felt bruker verdien som vises i feltet (fra site/theme.json).',
  },
  access: {
    read: ({ req: { user } }) => Boolean(user),
    readVersions: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => canChangeAppearance(user as User | null, SINGLE_SITE),
  },
  versions: { drafts: true, max: 50 },
  hooks: { beforeChange: [appearanceGuard(BASE)], afterChange: [revalidateAppearance] },
  fields: [
    {
      // What saving does for those who may change the look; for the others, why the form is read-only (src/components/admin/AppearanceNote.tsx).
      name: 'accessNote',
      type: 'ui',
      admin: { components: { Field: { path: '/components/admin/AppearanceNote#AppearanceNote', clientProps: { publishers: SINGLE_SITE } } } },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Farger og hjørner',
          fields: [
            { name: 'colors', type: 'group', label: 'Farger', fields: [{ type: 'row', fields: colorFields }] },
            {
              name: 'radius',
              type: 'group',
              label: 'Hjørner',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'button', type: 'text', label: 'Knapper', validate: optional(LENGTH, LENGTH_HINT), admin: { placeholder: BASE.radius.button, width: '25%' } },
                    { name: 'card', type: 'text', label: 'Kort og bilder', validate: optional(LENGTH, LENGTH_HINT), admin: { placeholder: BASE.radius.card, width: '25%' } },
                  ],
                },
              ],
            },
          ],
        },
        { name: 'typography', label: 'Skrift', fields: TYPE_KEYS.map(typeGroup) },
        {
          label: 'Skriftfiler',
          description:
            'Skrifter lastet opp under Nettsted → Skriftfiler erstatter skriftene i site/fonts.ts. En skrift kan ha flere filer (vanlig, kursiv, fet). ' +
            'Under «Skrift» velger du hvilken tekststil som bruker hvilken skrift.',
          fields: [{ name: 'fonts', type: 'group', label: 'Skriftfiler', fields: FAMILIES.map(fontSlot) }],
        },
        {
          label: 'Oppsett og bevegelse',
          fields: [
            {
              name: 'header',
              type: 'group',
              label: 'Toppen av siden',
              fields: [
                {
                  name: 'layout',
                  type: 'select',
                  label: 'Oppsett',
                  options: HEADER_LAYOUTS.map((v) => ({ value: v, label: HEADER_LABELS[v] })),
                  admin: { description: from(BASE.header?.layout && HEADER_LABELS[BASE.header.layout]) },
                },
              ],
            },
            {
              name: 'pageTitle',
              type: 'select',
              label: 'Sidetittel',
              options: PAGE_TITLES.map((v) => ({ value: v, label: PAGE_TITLE_LABELS[v] })),
              admin: { description: from(BASE.pageTitle && PAGE_TITLE_LABELS[BASE.pageTitle], 'Gjelder sider; forsiden får aldri båndet.') },
            },
            {
              name: 'article',
              type: 'group',
              label: 'Artikler',
              fields: [
                {
                  name: 'layout',
                  type: 'select',
                  label: 'Oppsett',
                  options: ARTICLE_LAYOUTS.map((v) => ({ value: v, label: ARTICLE_LAYOUT_LABELS[v] })),
                  admin: { description: from(BASE.article?.layout && ARTICLE_LAYOUT_LABELS[BASE.article.layout]) },
                },
                {
                  name: 'image',
                  type: 'select',
                  label: 'Bildet ved siden av teksten',
                  options: ARTICLE_IMAGES.map((v) => ({ value: v, label: ARTICLE_IMAGE_LABELS[v] })),
                  admin: { description: from(BASE.article?.image && ARTICLE_IMAGE_LABELS[BASE.article.image]) },
                },
                {
                  name: 'related',
                  type: 'select',
                  label: 'Andre artikler',
                  options: ARTICLE_RELATED.map((v) => ({ value: v, label: ARTICLE_RELATED_LABELS[v] })),
                  admin: { description: from(BASE.article?.related && ARTICLE_RELATED_LABELS[BASE.article.related]) },
                },
              ],
            },
            {
              name: 'footer',
              type: 'group',
              label: 'Bunnen av siden',
              fields: [
                {
                  name: 'tone',
                  type: 'select',
                  label: 'Farge',
                  options: FOOTER_TONES.map((v) => ({ value: v, label: FOOTER_LABELS[v] })),
                  admin: { description: from(BASE.footer?.tone && FOOTER_LABELS[BASE.footer.tone]) },
                },
                {
                  name: 'layout',
                  type: 'select',
                  label: 'Logo',
                  options: FOOTER_LAYOUTS.map((v) => ({ value: v, label: FOOTER_LAYOUT_LABELS[v] })),
                  admin: { description: from(BASE.footer?.layout && FOOTER_LAYOUT_LABELS[BASE.footer.layout]) },
                },
                {
                  name: 'bottom',
                  type: 'select',
                  label: 'Nederste linje',
                  options: FOOTER_BOTTOMS.map((v) => ({ value: v, label: FOOTER_BOTTOM_LABELS[v] })),
                  admin: { description: from(BASE.footer?.bottom && FOOTER_BOTTOM_LABELS[BASE.footer.bottom]) },
                },
                {
                  name: 'contact',
                  type: 'select',
                  label: 'Kontaktinfo',
                  options: FOOTER_CONTACTS.map((v) => ({ value: v, label: FOOTER_CONTACT_LABELS[v] })),
                  admin: { description: from(BASE.footer?.contact && FOOTER_CONTACT_LABELS[BASE.footer.contact]) },
                },
              ],
            },
            {
              name: 'motion',
              type: 'select',
              label: 'Bevegelse',
              options: MOTIONS.map((v) => ({ value: v, label: MOTION_LABELS[v] })),
              admin: { description: from(BASE.motion && MOTION_LABELS[BASE.motion], 'Besøkende som har bedt om mindre bevegelse, ser aldri toningen.') },
            },
          ],
        },
        {
          name: 'blocks',
          label: 'Blokker',
          description: 'Utseendet blokkene får når redaktøren lar «Utseende» stå på «Automatisk».',
          fields: (Object.keys(LOOKS) as LookBlock[]).map((block) => ({
            name: block,
            type: 'select' as const,
            label: BLOCK_LABELS[block],
            options: LOOKS[block].map((v) => ({ value: v, label: LOOK_LABELS[block][v] })),
            admin: { description: from(BASE.blocks?.[block] && LOOK_LABELS[block][BASE.blocks[block] as string]) },
          })),
        },
      ],
    },
  ],
}
