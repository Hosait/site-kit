import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionConfig, Condition, Where } from 'payload'
import { APIError } from 'payload'

import { canCreateContent, canPublish, deleteDraftContent, publishedOrLoggedIn, updateDraftContent } from '@/access/siteAccess'
import { deleteComments, guardPublish, guardUnpublish, workflowOnChange } from '@/collections/editorial/hooks'
import { editorialFields } from '@/collections/editorial/fields'
import { aiEditEndpoint } from '@/collections/editorial/aiEdit'
import { pageHomeEndpoint, pageTreeEndpoint } from './pageTree'
import { workflowEndpoint } from '@/collections/editorial/endpoint'
import { pageLayoutBlocks } from '@/blocks/layouts'
import { seoTab } from '@/fields/seo'
import { siteColumn, siteField } from '@/fields/site'
import { slugify } from '@/lib/slugify'
import { expandPresets, startFromTemplate } from '@/hooks/reusableContent'
import { revalidateDoc, revalidateDocDelete } from '@/lib/revalidate'
import { indexDoc, unindexDoc } from '@/lib/search/indexer'
import { previewUrl } from '@/lib/preview'
import type { Page } from '@/payload-types'
import { DEFAULT_LOCALE } from '@/lib/sites'
import { msg } from '@/lib/admin-i18n'
import { advancedField } from '@/lib/admin-nav'

// Who places pages in «Sidetre» instead of the form: those who may publish (moving changes live addresses).
const byTree: Condition = (_data, _sibling, { user }) => canPublish(user as Parameters<typeof canPublish>[0])
const notByTree: Condition = (data, sibling, ctx) => !byTree(data, sibling, ctx)

/**
 * Sider er hierarkiske: `path` (f.eks. `om-oss/kontakt`) bygges av forelderens sti + egen slug,
 * per språk. Forsiden har `isHome` og tom sti. Stien er unik per nettsted og språk.
 */
const computePath: CollectionBeforeChangeHook<Page> = async ({ data, req, originalDoc }) => {
  // The approval buttons save only the workflow state; the address stays as it is.
  if (req.context.workflowTransition) return data
  const locale = req.locale && req.locale !== 'all' ? req.locale : DEFAULT_LOCALE
  const site = data.site ?? originalDoc?.site
  if (data.isHome) {
    data.slug = ''
    data.path = ''
  } else {
    const slug = data.slug ? slugify(data.slug) : slugify(data.title || '', { transliterate: true })
    if (!slug) {
      // Autosave stores an empty draft as soon as «create» opens; only publishing needs an address.
      if (data._status !== 'published') return data
      throw new APIError(msg('Siden må ha en slug eller tittel.'), 400)
    }
    data.slug = slug

    let parentPath = ''
    const parentId = typeof data.parent === 'object' ? data.parent?.id : data.parent
    if (parentId) {
      const parent = await req.payload.findByID({
        collection: 'pages',
        id: parentId,
        locale,
        depth: 0,
        draft: true,
        req,
        select: { path: true, site: true },
      })
      if (parent.site !== site) throw new APIError(msg('Forelder må høre til samme nettsted.'), 400)
      parentPath = parent.path ?? ''
    }
    // «Fast adresse» vinner, slik at adresser fra et gammelt nettsted kan beholdes uendret.
    const override = data.pathOverride?.trim().replace(/^\/+|\/+$/g, '')
    data.path = override || (parentPath ? `${parentPath}/${slug}` : slug)
  }

  const clash = await req.payload.find({
    collection: 'pages',
    locale,
    depth: 0,
    limit: 1,
    draft: true,
    req,
    where: {
      and: [
        { site: { equals: site } },
        { path: { equals: data.path } },
        ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
      ],
    },
  })
  if (clash.totalDocs > 0) {
    throw new APIError(msg('Stien «/{path}» er allerede i bruk på dette nettstedet.', { path: String(data.path) }), 400)
  }
  return data
}

/** Når en side flytter eller får ny slug, må undersidenes stier bygges på nytt. */
const resaveChildren: CollectionAfterChangeHook<Page> = async ({ doc, previousDoc, req }) => {
  if (doc.path === previousDoc?.path || req.context.skipResaveChildren) return doc
  const locale = req.locale && req.locale !== 'all' ? req.locale : DEFAULT_LOCALE
  const children = await req.payload.find({
    collection: 'pages',
    where: { parent: { equals: doc.id } },
    locale,
    depth: 0,
    limit: 0,
    draft: true,
    req,
  })
  for (const child of children.docs) {
    await req.payload.update({
      collection: 'pages',
      id: child.id,
      locale,
      data: { slug: child.slug },
      draft: child._status !== 'published',
      req,
    })
  }
  return doc
}

export const Pages: CollectionConfig<'pages'> = {
  slug: 'pages',
  labels: { singular: 'Side', plural: 'Sider' },
  access: {
    create: canCreateContent,
    delete: deleteDraftContent,
    read: publishedOrLoggedIn,
    update: updateDraftContent,
  },
  defaultPopulate: { title: true, path: true, site: true },
  admin: {
    defaultColumns: ['title', 'path', ...siteColumn(), '_status', 'updatedAt'],
    pagination: { defaultLimit: 25 },
    listSearchableFields: ['title', 'path'],
    useAsTitle: 'title',
    group: 'Innhold',
    livePreview: { url: ({ data, locale }) => previewUrl('pages', data, locale?.code) },
    components: {
      edit: { beforeDocumentControls: ['/components/visual-editor/OpenVisualEditor#OpenVisualEditor'] },
      beforeListTable: ['/components/admin/page-tree/TreeLink#TreeLink'],
    },
    preview: (data, { locale }) => previewUrl('pages', data, locale),
  },
  fields: [
    { name: 'title', type: 'text', label: 'Tittel', required: true, localized: true, admin: { components: { Cell: '/components/admin/ListCells#PageTitleCell' } } },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Innhold',
          fields: [
            {
              name: 'layout',
              type: 'blocks',
              label: 'Seksjoner',
              labels: { singular: 'Seksjon', plural: 'Seksjoner' },
              blocks: pageLayoutBlocks,
              localized: true,
              admin: { initCollapsed: true },
            },
          ],
        },
        seoTab,
      ],
    },
    siteField(),
    {
      name: 'template',
      type: 'relationship',
      relationTo: 'pageTemplates',
      label: 'Start fra sidemal',
      admin: {
        position: 'sidebar',
        description: 'Bare for en side uten seksjoner: siden får en kopi av malens seksjoner. Etterpå er den uavhengig av malen.',
        condition: (data) => !data?.layout?.length,
        components: { Field: '/components/admin/ApplyingRelationshipField#ApplyingRelationshipField' },
      },
      filterOptions: ({ data }): Where => ({ site: { equals: data?.site } }),
    },
    {
      type: 'collapsible',
      label: 'Adresse og plassering',
      admin: { position: 'sidebar' },
      fields: [
        {
          // Those who may publish place pages in «Sidetre» (drag, arrows, «Gjør til forside»); here they see
          // where the page is. The three fields below stay for those who may not move pages there.
          name: 'placement',
          type: 'ui',
          label: 'Plassering',
          admin: { condition: byTree, disableListColumn: true, components: { Field: '/components/admin/page-tree/PlacementField#PlacementField' } },
        },
        {
          name: 'isHome',
          type: 'checkbox',
          label: 'Forside',
          admin: { condition: notByTree },
        },
        {
          name: 'parent',
          type: 'relationship',
          relationTo: 'pages',
          label: 'Overordnet side',
          admin: { condition: (data, sibling, ctx) => notByTree(data, sibling, ctx) && !data?.isHome },
          filterOptions: ({ data, id }): Where => ({
            and: [{ site: { equals: data?.site } }, ...(id ? [{ id: { not_equals: id } } as Where] : [])],
          }),
        },
        {
          name: 'order',
          type: 'number',
          label: 'Rekkefølge blant søsken',
          admin: { description: 'Lavest først. Tomt = alfabetisk.', condition: notByTree },
        },
        {
          name: 'slug',
          type: 'text',
          label: 'Slug',
          localized: true,
          index: true,
          admin: {
            description: 'Siste del av adressen. Lages fra tittelen hvis tom.',
            condition: (data) => !data?.isHome,
          },
        },
        {
          name: 'path',
          type: 'text',
          label: 'Adresse',
          localized: true,
          index: true,
          admin: { readOnly: true, components: { Cell: '/components/admin/ListCells#AddressCell' } },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'I oversikter og menyer',
      admin: { position: 'sidebar' },
      fields: [
        {
          name: 'cardImage',
          type: 'upload',
          relationTo: 'media',
          label: 'Bilde i oversikter',
          admin: { description: 'Brukes når siden vises som kort. Tomt = første bilde på siden.' },
        },
        {
          name: 'summary',
          type: 'textarea',
          label: 'Kort beskrivelse i oversikter',
          localized: true,
        },
        {
          name: 'hideFromNav',
          type: 'checkbox',
          label: 'Skjul i undermeny',
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Avansert',
      admin: { position: 'sidebar', initCollapsed: true, condition: advancedField },
      fields: [
        {
          name: 'pathOverride',
          type: 'text',
          label: 'Fast adresse',
          localized: true,
          admin: {
            description: 'Overstyrer adressen, f.eks. for å beholde en adresse fra det gamle nettstedet. Uten / foran.',
            condition: (data) => !data?.isHome,
          },
        },
        {
          name: 'bandTitle',
          type: 'text',
          localized: true,
          label: 'Tekst i båndet',
          admin: {
            description: 'Når sidetittelen vises i et grått bånd øverst: teksten der. Tomt = tittelen på toppsiden.',
          },
        },
        {
          name: 'hideBand',
          type: 'checkbox',
          label: 'Uten bånd øverst',
          admin: {
            description: 'Når sidetittelen ellers vises i et grått bånd øverst: ikke på denne siden.',
          },
        },
        {
          name: 'contents',
          type: 'checkbox',
          label: 'Innholdsliste ved siden av teksten',
          admin: {
            description: 'Overskriftene i teksten (Overskrift 2) som lenker: ved siden av teksten på store skjermer, i en stripe øverst på mindre.',
          },
        },
        {
          name: 'contentsIntro',
          type: 'checkbox',
          label: 'Første seksjon med overskrift er en innledning',
          admin: {
            condition: (data) => Boolean(data?.contents),
            description: 'Den står over innholdslisten i full bredde og er ikke med i listen. Listen starter med seksjonen etter.',
          },
        },
        {
          name: 'backLink',
          type: 'checkbox',
          label: 'Lenke tilbake til siden over',
          admin: { condition: (data) => Boolean(data?.parent) },
        },
      ],
    },
    ...editorialFields(),
  ],
  endpoints: [workflowEndpoint('pages'), aiEditEndpoint, pageTreeEndpoint, pageHomeEndpoint],
  hooks: {
    beforeChange: [guardPublish, workflowOnChange, startFromTemplate, expandPresets, computePath],
    afterChange: [guardUnpublish, resaveChildren, revalidateDoc, indexDoc],
    afterDelete: [revalidateDocDelete, unindexDoc, deleteComments],
  },
  versions: {
    drafts: { autosave: { interval: 400 }, schedulePublish: true },
    maxPerDoc: 50,
  },
}
