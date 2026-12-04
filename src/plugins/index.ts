import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { seoPlugin } from '@payloadcms/plugin-seo'
import type { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import { FixedToolbarFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { s3Storage } from '@payloadcms/storage-s3'
import type { Field, Plugin } from 'payload'

import { publishersOnly } from '@/access/siteAccess'
import { hiddenUnless } from '@/lib/admin-nav'
import { formRetentionFields } from '@/collections/formRetentionFields'
import { withBlockLabel } from '@/fields/rowLabels'
import { ignoreClientCreatedAt, limitSubmissions } from '@/collections/formSubmissionHooks'
import { revalidateRedirects } from '@/hooks/revalidateRedirects'
import { publicFileURL } from '@/lib/file-url'
import { DEFAULT_LOCALE, DEFAULT_SITE, FORMS, isLocale, isSiteKey, localePath, siteOrigin, SITES } from '@/lib/sites'
import { SITE_OPTIONS } from '@/lib/sites'

const generateTitle: GenerateTitle = ({ doc }) => {
  const key: unknown = doc?.site
  const site = isSiteKey(key) ? SITES[key] : SITES[DEFAULT_SITE]
  return doc?.title ? `${doc.title} | ${site.name}` : site.name
}

const generateURL: GenerateURL = ({ doc, locale, collectionSlug }) => {
  const key: unknown = doc?.site
  const site = isSiteKey(key) ? key : DEFAULT_SITE
  const loc = isLocale(locale) ? locale : DEFAULT_LOCALE
  const path =
    collectionSlug === 'articles'
      ? localePath(loc, `${SITES[site].articleBase[loc]}/${doc?.slug ?? ''}`)
      : localePath(loc, (doc?.path as string) ?? '')
  return siteOrigin(site) + path
}

/**
 * Media og dokumenter lagres i Hosaits S3 når S3_BUCKET er satt; ellers på disk (lokal utvikling).
 * Filene ligger under prefikset `public/`, som er gjort offentlig lesbart i Hosait, og lenkes
 * direkte til s3.hosait.com – Node-prosessen serverer aldri bildebytes.
 */
const publicCollection = (folder: string) => ({
  prefix: `public/${folder}`,
  disablePayloadAccessControl: true as const,
  generateFileURL: ({ filename, prefix }: { filename: string; prefix?: string }) => publicFileURL(folder, filename, prefix),
})
// Alltid registrert (alwaysInsertFields), slik at databaseskjemaet er likt lokalt og på Hosait;
// selve S3-lagringen er bare på når S3_BUCKET er satt.
const storage: Plugin[] = [
  s3Storage({
    enabled: Boolean(process.env.S3_BUCKET),
    alwaysInsertFields: true,
    collections: { media: publicCollection('media'), documents: publicCollection('documents') },
    bucket: process.env.S3_BUCKET || 'local',
    config: {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION || 'oslo',
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      },
    },
  }),
]

export const plugins: Plugin[] = [
  redirectsPlugin({
    collections: ['pages', 'articles'],
    overrides: {
      labels: { singular: 'Omdirigering', plural: 'Omdirigeringer' },
      // The plugin sets only read; hidden from the sidebar is not enough, the API would take any signed-in user.
      access: { create: publishersOnly, update: publishersOnly, delete: publishersOnly },
      admin: { group: 'Innstillinger', hidden: hiddenUnless.publisher },
      // @ts-expect-error mapped fields don't resolve to the same type
      fields: ({ defaultFields }) => [
        {
          name: 'site',
          type: 'select',
          label: 'Nettsted',
          options: SITE_OPTIONS,
          admin: { description: 'Tomt = gjelder alle nettsteder.' },
        },
        ...defaultFields.map((field) =>
          'name' in field && field.name === 'from'
            ? { ...field, admin: { description: 'Gammel sti, f.eks. /en/career/test' } }
            : field,
        ),
        {
          name: 'permanent',
          type: 'checkbox',
          label: 'Permanent (301)',
          defaultValue: true,
        },
      ],
      hooks: { afterChange: [revalidateRedirects] },
    },
  }),
  seoPlugin({ generateTitle, generateURL }),
  formBuilderPlugin({
    fields: { payment: false, state: false },
    formOverrides: {
      labels: { singular: 'Skjema', plural: 'Skjemaer' },
      // The plugin sets only read; the rest would be open to every signed-in user, reviewers included.
      access: { create: publishersOnly, update: publishersOnly, delete: publishersOnly },
      admin: { group: 'Skjemaer' },
      fields: ({ defaultFields }) => [
        ...defaultFields.map((field) =>
          // The form's fields closed, each named by its label (not Payload's empty «Untitled» name).
          field.type === 'blocks' && field.name === 'fields'
            ? { ...field, admin: { ...field.admin, initCollapsed: true }, blocks: field.blocks.map(withBlockLabel) }
            : 'name' in field && field.name === 'confirmationMessage'
            ? {
                ...field,
                editor: lexicalEditor({
                  features: ({ rootFeatures }) => [
                    ...rootFeatures,
                    FixedToolbarFeature(),
                    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3'] }),
                  ],
                }),
              }
            : field,
        ),
        ...formRetentionFields(FORMS.retentionDays),
      ],
    },
    formSubmissionOverrides: {
      labels: { singular: 'Innsending', plural: 'Innsendinger' },
      // Visitors create (the plugin's default); deleting what they sent takes the publish right.
      access: { delete: publishersOnly },
      hooks: { beforeValidate: [limitSubmissions], beforeChange: [ignoreClientCreatedAt] },
      admin: { group: 'Skjemaer', defaultColumns: ['form', 'site', 'pagePath', 'createdAt'] },
      // Hvor skjemaet ble sendt fra (siden, ikke besøket): til besøksanalysen.
      fields: ({ defaultFields }) => [
        ...defaultFields.map((field): Field => {
          if (field.type === 'relationship' && field.name === 'form') return { ...field, label: 'Skjema' }
          // The answers to read, with the form's labels, in place of an editable list of names and values.
          if (field.type === 'array' && field.name === 'submissionData')
            return { ...field, label: 'Svar', admin: { ...field.admin, components: { ...field.admin?.components, Field: '/components/admin/SubmissionAnswers#SubmissionAnswers' } } }
          return field
        }),
        { name: 'site', type: 'text', label: 'Nettsted', admin: { readOnly: true, position: 'sidebar' } },
        { name: 'locale', type: 'text', label: 'Språk', admin: { readOnly: true, position: 'sidebar' } },
        { name: 'pagePath', type: 'text', label: 'Side', admin: { readOnly: true, position: 'sidebar' } },
      ],
    },
  }),
  ...storage,
  quietColumns,
]

const noColumn = <F extends Field>(field: F): F => ({ ...field, admin: { ...field.admin, disableListColumn: true } })
// Upload fields from Payload and the storage plugin: file addresses, storage keys and every picture size.
const UPLOAD_TECHNICAL = ['url', 'thumbnailURL', 'prefix', '_objectKey', 'sizes']

/** A field and its subfields without the ones a list column has nothing to show for: display-only fields with no cell of their own. */
function quiet(field: Field): Field {
  if (field.type === 'ui') return field.admin?.components?.Cell ? field : noColumn(field)
  if (field.type === 'tabs') return { ...field, tabs: field.tabs.map((tab) => ({ ...tab, fields: tab.fields.map(quiet) })) }
  if ('fields' in field && Array.isArray(field.fields)) return { ...field, fields: field.fields.map(quiet) } as Field
  return field
}

/**
 * Keeps technical fields out of the lists' «Kolonner» picker: the upload fields (files' addresses,
 * storage keys, picture sizes), display-only fields such as the SEO preview, and a form submission's
 * raw answers. Last among the plugins, so the fields the others add are there. Payload adds its own
 * upload fields when it sanitizes the config, after the plugins; a field of the same name here is
 * merged into Payload's (mergeBaseFields), so `thumbnailURL` is named here to turn its column off.
 */
function quietColumns(config: Parameters<Plugin>[0]): ReturnType<Plugin> {
  return {
    ...config,
    collections: config.collections?.map((collection) => {
      let fields = collection.fields.map(quiet)
      if (collection.slug === 'form-submissions') fields = fields.map((f) => ('name' in f && f.name === 'submissionData' ? noColumn(f) : f))
      if (collection.upload) {
        fields = fields.map((f) => ('name' in f && UPLOAD_TECHNICAL.includes(f.name) ? noColumn(f) : f))
        if (!fields.some((f) => 'name' in f && f.name === 'thumbnailURL')) fields.push(noColumn({ name: 'thumbnailURL', type: 'text' }))
      }
      return { ...collection, fields }
    }),
  }
}
