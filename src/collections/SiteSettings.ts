import type { CollectionConfig, Field } from 'payload'

import { hiddenUnless } from '@/lib/admin-nav'
import { anyone } from '@/access/anyone'
import { adminOnly, editorOfSite } from '@/access/siteAccess'
import { link } from '@/fields/link'
import { withRowLabels } from '@/fields/rowLabels'
import { siteField } from '@/fields/site'
import { revalidateDoc } from '@/lib/revalidate'
import { SITE_CONFIG } from '@/lib/sites'

/**
 * Meny, bunntekst og organisasjonsdata – ett dokument per nettsted.
 * (Payload-globals er singletons, så vi bruker en samling med unikt `site`.)
 */
const navItem: Field[] = [link({ name: 'link', appearance: false })]

export const SiteSettings: CollectionConfig = {
  slug: 'site-settings',
  labels: { singular: 'Nettstedsinnstillinger', plural: 'Nettstedsinnstillinger' },
  access: { read: anyone, create: adminOnly, delete: adminOnly, update: editorOfSite },
  admin: { useAsTitle: 'site', group: 'Innstillinger', hidden: hiddenUnless.editor, defaultColumns: ['site', 'updatedAt'] },
  fields: withRowLabels([
    siteField({ unique: true, admin: {} }),
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Hovedmeny',
          fields: [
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
          ],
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
  ]),
  hooks: { afterChange: [revalidateDoc] },
}
