import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { canCreateContent, deleteDraftContent, publishedOrLoggedIn, updateDraftContent } from '@/access/siteAccess'
import { deleteComments, guardPublish, guardUnpublish, workflowOnChange } from '@/collections/editorial/hooks'
import { editorialFields } from '@/collections/editorial/fields'
import { workflowEndpoint } from '@/collections/editorial/endpoint'
import { richTextEditor } from '@/fields/richText'
import { seoTab } from '@/fields/seo'
import { siteColumn, siteField } from '@/fields/site'
import { previewUrl } from '@/lib/preview'
import { revalidateDoc, revalidateDocDelete } from '@/lib/revalidate'
import { indexDoc, unindexDoc } from '@/lib/search/indexer'
import { slugify } from '@/lib/slugify'
import type { Article } from '@/payload-types'
import { DEFAULT_LOCALE, SITE_CONFIG } from '@/lib/sites'
import { msg } from '@/lib/admin-i18n'

/** Artikler (nyheter, fagblogg …; typene står i site/config.ts). Adresse: /{språk}/{articleBase}/{slug}. */
const normalizeSlug: CollectionBeforeChangeHook<Article> = async ({ data, req, originalDoc }) => {
  // The approval buttons save only the workflow state; the slug stays as it is.
  if (req.context.workflowTransition) return data
  const locale = req.locale && req.locale !== 'all' ? req.locale : DEFAULT_LOCALE
  data.slug = data.slug ? slugify(data.slug) : slugify(data.title || '', { transliterate: true })
  if (!data.slug) {
    // Autosave stores an empty draft as soon as «create» opens; only publishing needs an address.
    if (data._status !== 'published') return data
    throw new APIError(msg('Artikkelen må ha en slug eller tittel.'), 400)
  }
  if (!data.publishedAt && data._status === 'published') data.publishedAt = new Date().toISOString()

  const site = data.site ?? originalDoc?.site
  const clash = await req.payload.find({
    collection: 'articles',
    locale,
    depth: 0,
    limit: 1,
    draft: true,
    req,
    where: {
      and: [
        { site: { equals: site } },
        { slug: { equals: data.slug } },
        ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
      ],
    },
  })
  if (clash.totalDocs > 0) throw new APIError(msg('Slug «{slug}» er allerede i bruk.', { slug: String(data.slug) }), 400)
  return data
}

export const Articles: CollectionConfig<'articles'> = {
  slug: 'articles',
  labels: { singular: 'Artikkel', plural: 'Artikler' },
  access: {
    create: canCreateContent,
    delete: deleteDraftContent,
    read: publishedOrLoggedIn,
    update: updateDraftContent,
  },
  // Newest first: the oldest articles (from 2018) came first before.
  defaultSort: '-publishedAt',
  defaultPopulate: { title: true, slug: true, site: true, kind: true, publishedAt: true, lead: true, heroImage: true, cardImage: true },
  admin: {
    defaultColumns: ['title', ...siteColumn(), 'kind', 'publishedAt', '_status', 'workflow'],
    pagination: { defaultLimit: 25 },
    listSearchableFields: ['title', 'slug'],
    useAsTitle: 'title',
    group: 'Innhold',
    livePreview: { url: ({ data, locale }) => previewUrl('articles', data, locale?.code) },
    preview: (data, { locale }) => previewUrl('articles', data, locale),
  },
  fields: [
    { name: 'title', type: 'text', label: 'Tittel', required: true, localized: true },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Innhold',
          fields: [
            { name: 'lead', type: 'textarea', label: 'Ingress', localized: true },
            { name: 'heroImage', type: 'upload', relationTo: 'media', label: 'Hovedbilde' },
            {
              name: 'cardImage',
              type: 'upload',
              relationTo: 'media',
              label: 'Bilde i oversikter',
              admin: { description: 'Brukes når artikkelen vises i lister og kort. Tomt = hovedbildet.' },
            },
            { name: 'content', type: 'richText', editor: richTextEditor, label: 'Brødtekst', localized: true },
          ],
        },
        seoTab,
      ],
    },
    siteField(),
    {
      name: 'kind',
      type: 'select',
      label: 'Type',
      required: true,
      defaultValue: Object.keys(SITE_CONFIG.articleKinds)[0],
      options: Object.entries(SITE_CONFIG.articleKinds).map(([value, l]) => {
        const labels = l as Record<string, string>
        return { value, label: { nb: labels[DEFAULT_LOCALE], en: labels.en ?? labels[DEFAULT_LOCALE] } }
      }),
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: 'Publiseringsdato',
      index: true,
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly', displayFormat: 'd. MMM yyyy' } },
    },
    {
      name: 'pinned',
      type: 'checkbox',
      label: 'Øverst i lister',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Vises før de andre i artikkelstrømmer, uansett dato.' },
    },
    {
      name: 'slug',
      type: 'text',
      label: 'Slug',
      localized: true,
      index: true,
      admin: { position: 'sidebar', description: 'Lages fra tittelen hvis tom.' },
    },
    ...editorialFields(),
  ],
  endpoints: [workflowEndpoint('articles')],
  hooks: {
    beforeChange: [guardPublish, workflowOnChange, normalizeSlug],
    afterChange: [guardUnpublish, revalidateDoc, indexDoc],
    afterDelete: [revalidateDocDelete, unindexDoc, deleteComments],
  },
  versions: {
    drafts: { autosave: { interval: 400 }, schedulePublish: true },
    maxPerDoc: 30,
  },
}
