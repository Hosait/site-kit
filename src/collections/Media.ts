import type { CollectionConfig, ImageSize } from 'payload'

import { anyone } from '@/access/anyone'
import { authenticated } from '@/access/authenticated'
import { publicFileURL } from '@/lib/file-url'
import { MEDIA_MIME_TYPES } from '@/lib/upload-types'

/**
 * Bilder og video. Alle størrelser lages som WebP ved opplasting, slik at serveren
 * aldri skalerer bilder når besøkende ber om dem (Hosait gir oss 1 CPU).
 */
const webp = (name: string, width: number, height?: number): ImageSize => ({
  name,
  width,
  height,
  withoutEnlargement: true,
  formatOptions: { format: 'webp', options: { quality: 78 } },
  ...(height ? { position: 'centre' } : {}),
})

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Bilde/video', plural: 'Bilder og video' },
  folders: true,
  access: { create: authenticated, delete: authenticated, read: anyone, update: authenticated },
  admin: {
    group: 'Innhold',
    defaultColumns: ['filename', 'alt', 'updatedAt'],
    pagination: { defaultLimit: 25 },
    // Pictures as a grid (or the table): src/components/admin/MediaViewToggle.tsx.
    components: { beforeListTable: ['/components/admin/MediaViewToggle#MediaViewToggle'] },
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Alternativ tekst',
      localized: true,
      admin: {
        description:
          'Beskriv hva bildet viser for dem som ikke ser det (universell utforming). Tomt bare for rent dekorative bilder.',
      },
    },
    { name: 'credit', type: 'text', label: 'Fotograf/kreditering' },
  ],
  upload: {
    staticDir: 'uploads/media',
    // Built from the file name, as the S3 plugin does: Payload's own thumbnail address
    // (/api/media/file/…) has no file behind it when the files are in S3.
    adminThumbnail: ({ doc }) => {
      const thumb = (doc.sizes as { thumb?: { filename?: string | null } } | undefined)?.thumb?.filename
      const file = thumb || (String(doc.mimeType ?? '').startsWith('image/') ? (doc.filename as string | undefined) : undefined)
      return file ? publicFileURL('media', file, doc.prefix as string | undefined) : null
    },
    focalPoint: true,
    mimeTypes: MEDIA_MIME_TYPES,
    imageSizes: [
      webp('thumb', 400),
      webp('sm', 768),
      webp('md', 1280),
      webp('lg', 1920),
      webp('xl', 2560),
      webp('og', 1200, 630),
    ],
  },
}
