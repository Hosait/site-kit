import type { CollectionConfig, Field } from 'payload'

import { hiddenUnless } from '@/lib/admin-nav'
import { adminOnly, publishedOrLoggedIn, updateDraftContent } from '@/access/siteAccess'
import { workflowEndpoint } from '@/collections/editorial/endpoint'
import { editorialFields } from '@/collections/editorial/fields'
import { deleteComments, guardPublish, guardUnpublish, workflowOnChange } from '@/collections/editorial/hooks'
import { link } from '@/fields/link'
import { withRowLabels } from '@/fields/rowLabels'
import { siteField } from '@/fields/site'
import { previewUrl } from '@/lib/preview'
import { revalidateDoc } from '@/lib/revalidate'
import { SITE_CONFIG, SITE_OPTIONS, type SiteKey } from '@/lib/sites'

/**
 * Meny, bunntekst og organisasjonsdata – ett dokument per nettsted.
 * (Payload-globals er singletons, så vi bruker en samling med unikt `site`.)
 */
const navItem: Field[] = [link({ name: 'link', appearance: false })]

const siteName = (site: unknown) => SITE_OPTIONS.find((o) => o.value === site)?.label ?? String(site ?? '')

/** The «Hovedmeny» tab; the visual editor's «Meny» tab edits the same fields on the page. */
export const menuFields: Field[] = [
  {
    name: 'nav',
    type: 'array',
    label: 'Menypunkter',
    localized: true,
    maxRows: 7,
    admin: { initCollapsed: true },
    fields: [
      ...navItem,
      {
        name: 'children',
        type: 'array',
        label: 'Undermeny',
        admin: { initCollapsed: true },
        fields: navItem,
      },
    ],
  },
  {
    ...link({ name: 'contactLink', label: 'Kontaktknapp (høyre i menyen)', appearance: false, required: false }),
    localized: true,
  } as Field,
]

export const SiteSettings: CollectionConfig = {
  slug: 'site-settings',
  labels: { singular: 'Nettstedsinnstillinger', plural: 'Nettstedsinnstillinger' },
  // Visitors read only what is published; drafts are for those signed in (and preview).
  // Editors save drafts and send them for approval; publishers publish (the menu and footer show on every page).
  access: { read: publishedOrLoggedIn, create: adminOnly, delete: adminOnly, update: updateDraftContent },
  admin: {
    useAsTitle: 'title',
    group: 'Innstillinger',
    hidden: hiddenUnless.member,
    defaultColumns: ['site', 'updatedAt'],
    // The menu and footer show on every page: preview them on the home page.
    livePreview: { url: ({ data, locale }) => previewUrl('pages', { site: data?.site, path: '' }, locale?.code) },
    preview: (data, { locale }) => previewUrl('pages', { site: data?.site as SiteKey | undefined, path: '' }, locale),
    // One settings document in reach (one site): the list opens it, so settings are one screen.
    components: { beforeList: ['/components/admin/SingleSettings#SingleSettings'] },
  },
  fields: withRowLabels([
    siteField({ unique: true, admin: {} }),
    {
      // The settings' name in the admin: the site's name, not its key (`main`). Payload's title must be a stored field;
      // it is read from the site on every read, so settings saved before this field existed have it too.
      name: 'title',
      type: 'text',
      admin: { hidden: true },
      hooks: {
        beforeChange: [({ siblingData }) => siteName(siblingData.site)],
        afterRead: [({ siblingData }) => siteName(siblingData.site)],
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Hovedmeny',
          fields: menuFields,
        },
        {
          label: 'Bunntekst',
          fields: [
            {
              name: 'footerSection',
              type: 'relationship',
              relationTo: 'globalSections',
              label: 'Seksjon over bunnteksten',
              // Only the settings' own site: a site never shows another site's section.
              filterOptions: ({ data }) => (data?.site ? { site: { equals: data.site } } : true),
              admin: { description: 'En felles seksjon som vises nederst på alle sider og artikler, rett over bunnteksten (for eksempel nyhetsbrev).' },
            },
            {
              name: 'footerText',
              type: 'richText',
              label: 'Tekst under logoen',
              localized: true,
              admin: { description: 'Kort om virksomheten, kontorer og lignende. Vises i bunnteksten under logoen.' },
            },
            {
              name: 'footerColumns',
              type: 'array',
              label: 'Kolonner',
              localized: true,
              maxRows: 5,
              admin: { initCollapsed: true },
              fields: [
                { name: 'heading', type: 'text', label: 'Overskrift' },
                { name: 'text', type: 'richText', label: 'Tekst', admin: { description: 'Kort tekst over lenkene, for eksempel om nyhetsbrevet.' } },
                { name: 'links', type: 'array', label: 'Lenker', fields: navItem },
              ],
            },
            { name: 'copyright', type: 'text', label: 'Copyright-linje', localized: true },
            { name: 'legal', type: 'textarea', label: 'Juridisk tekst', localized: true },
            {
              name: 'legalLinks',
              type: 'array',
              label: 'Personvern/cookies-lenker',
              localized: true,
              fields: navItem,
            },
          ],
        },
        {
          label: 'Organisasjon',
          description: 'Brukes i strukturerte data (Google) og kontaktinfo.',
          // Standardverdier fra site/config.ts er funksjoner: de settes når dokumentet opprettes
          // (import, admin) og blir ikke databasestandarder, så nytt merkenavn krever ingen migrasjon.
          fields: [
            { name: 'legalName', type: 'text', label: 'Juridisk navn', defaultValue: () => SITE_CONFIG.brand.legalName },
            { name: 'orgNumber', type: 'text', label: 'Organisasjonsnummer' },
            { name: 'phone', type: 'text', label: 'Telefon' },
            { name: 'email', type: 'email', label: 'E-post' },
            {
              name: 'address',
              type: 'group',
              label: 'Besøksadresse',
              fields: [
                { name: 'street', type: 'text', label: 'Gate' },
                { name: 'postalCode', type: 'text', label: 'Postnr.' },
                { name: 'city', type: 'text', label: 'Sted' },
                { name: 'country', type: 'text', label: 'Land', defaultValue: () => SITE_CONFIG.brand.country },
              ],
            },
            {
              name: 'social',
              type: 'array',
              label: 'Sosiale medier',
              fields: [
                {
                  name: 'network',
                  type: 'select',
                  options: ['linkedin', 'facebook', 'instagram', 'youtube'].map((v) => ({ label: v, value: v })),
                  required: true,
                },
                { name: 'url', type: 'text', required: true },
              ],
            },
          ],
        },
      ],
    },
    ...editorialFields(),
  ]),
  hooks: { beforeChange: [guardPublish, workflowOnChange], afterChange: [guardUnpublish, revalidateDoc], afterDelete: [deleteComments] },
  endpoints: [workflowEndpoint('site-settings')],
  // Changes are drafts until published, like pages: the menu and footer no longer change live on save.
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 20 },
}
